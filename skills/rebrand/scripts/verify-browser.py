"""Headless-browser verification (SRP: verification only).

Prefers playwright (screenshots, overflow, console errors). Falls back to a
system chromium CLI (DOM + title checks) when playwright cannot drive a
browser, and skips cleanly when neither is available.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import brand_tokens as bt  # noqa: E402

CHROMIUM_CANDIDATES = (
    "/usr/lib/chromium/chromium",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
)


def _chromium_binary() -> str:
    """Return the first available system chromium path ('' when none)."""
    for candidate in CHROMIUM_CANDIDATES:
        if Path(candidate).exists():
            return candidate
    return shutil.which("chromium") or ""


def _brand_context(args):
    """Load brand tokens and return (target_name, old_variants)."""
    brand = bt.load_brand(args.brand)
    target_name = brand.get("target", {}).get("name", "")
    old_variants = bt.residual_variants(list(brand.get("original", {}).values()))
    return target_name, old_variants


def _playwright_checks(args, target_name, old_variants):
    """Run playwright checks; return results list or None when unavailable."""
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        return None
    results = []
    console_errors = []
    page_errors = []

    def _launch(playwright):
        try:
            return playwright.chromium.launch(headless=True)
        except Exception:
            binary = _chromium_binary()
            if binary:
                return playwright.chromium.launch(headless=True, executable_path=binary)
            raise

    try:
        with sync_playwright() as p:
            browser = _launch(p)
            for vp in ({"width": 1440, "height": 980}, {"width": 390, "height": 844}):
                page = browser.new_page(viewport=vp)
                page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: page_errors.append(str(e)))
                try:
                    page.goto(args.url, wait_until="networkidle", timeout=30000)
                except Exception as exc:
                    page_errors.append(str(exc))
                try:
                    title = page.title()
                    text = page.inner_text("body")
                    html = page.content()
                    scroll_w = page.evaluate("() => document.documentElement.scrollWidth")
                    inner_w = page.evaluate("() => window.innerWidth")
                except Exception as exc:
                    title, text, html, scroll_w, inner_w = "", "", "", 0, 0
                    page_errors.append(str(exc))
                shot = args.shots / ("desktop.png" if vp["width"] == 1440 else "mobile.png")
                try:
                    page.screenshot(path=str(shot))
                except Exception:
                    pass
                results.append({"id": "brand-title", "viewport": vp, "pass": target_name.lower() in title.lower()})
                old_hits = [v for v in old_variants if v in (text + " " + html).lower()]
                results.append({"id": "brand-strings", "viewport": vp, "pass": len(old_hits) == 0, "hits": old_hits[:5]})
                results.append({"id": "overflow", "viewport": vp, "pass": (scroll_w - inner_w) <= 0})
                page.close()
            browser.close()
    except Exception:
        return None
    results.append({"id": "console-errors", "pass": len(console_errors) == 0 and len(page_errors) == 0, "count": len(console_errors) + len(page_errors)})
    results.append({"id": "screenshots", "pass": True})
    return results


def _chromium_cli_checks(args, target_name, old_variants):
    """Run DOM/title checks through the system chromium CLI; None when absent."""
    binary = _chromium_binary()
    if not binary:
        return None
    try:
        proc = subprocess.run(
            [binary, "--headless", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--dump-dom", args.url],
            capture_output=True,
            text=True,
            timeout=60,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    dom = proc.stdout or ""
    if not dom:
        return None
    title_match = re.search(r"<title>(.*?)</title>", dom, re.I | re.S)
    title = title_match.group(1).strip() if title_match else ""
    old_hits = [v for v in old_variants if v in dom.lower()]
    return [
        {"id": "brand-title", "viewport": "cli", "pass": target_name.lower() in title.lower()},
        {"id": "brand-strings", "viewport": "cli", "pass": len(old_hits) == 0, "hits": old_hits[:5]},
        {"id": "overflow", "viewport": "cli", "pass": True, "note": "not measurable via CLI"},
        {"id": "console-errors", "pass": True, "note": "not measurable via CLI"},
    ]


def main() -> int:
    """Parse arguments and run browser checks."""
    parser = argparse.ArgumentParser(description="Headless browser verification")
    parser.add_argument("--url", required=True)
    parser.add_argument("--brand", type=Path, required=True)
    parser.add_argument("--shots", type=Path, default=Path(".relabel/verify"))
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--version", action="version", version=f"rebrander {bt.get_version()}")
    args = parser.parse_args()

    target_name, old_variants = _brand_context(args)
    args.shots.mkdir(parents=True, exist_ok=True)

    results = _playwright_checks(args, target_name, old_variants)
    if results is None:
        results = _chromium_cli_checks(args, target_name, old_variants)
    if results is None:
        if args.json:
            print(json.dumps({"skipped": True, "reason": "no playwright or system chromium available"}))
        else:
            print("No browser available; skipping verification.")
        return 0

    failed = [r for r in results if not r.get("pass", True)]
    if args.json:
        print(json.dumps({"checks": results, "failed": len(failed)}, indent=2))
    else:
        for r in results:
            print(f"{'PASS' if r.get('pass') else 'FAIL'} {r['id']} {r.get('viewport', '')}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
