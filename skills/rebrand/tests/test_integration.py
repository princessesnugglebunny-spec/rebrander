"""Integration tests: MCP server, browser verification, pruning, review."""

import json
import subprocess
import sys
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent.parent / "scripts"


def run(script, *args):
    return subprocess.run([sys.executable, str(SCRIPTS / script), *args], capture_output=True, text=True)


def _brand(tmp_path, old="Old Name", new="New Name"):
    brand = tmp_path / "brand.json"
    brand.write_text(
        json.dumps({"original": {"name": old, "slug": old.lower().replace(" ", "-")},
                    "target": {"name": new, "slug": new.lower().replace(" ", "-")}}),
        encoding="utf-8",
    )
    return brand


def test_mcp_server_initialize_and_list(tmp_path):
    proc = subprocess.Popen(
        [sys.executable, str(SCRIPTS / "mcp-server.py")],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True,
    )
    reqs = (
        json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}}) + "\n"
        + json.dumps({"jsonrpc": "2.0", "id": 2, "method": "tools/list"}) + "\n"
    )
    out, _ = proc.communicate(reqs, timeout=60)
    lines = [json.loads(line) for line in out.splitlines() if line.strip()]
    assert lines[0]["result"]["serverInfo"]["name"] == "rebrander"
    tools = [t["name"] for t in lines[1]["result"]["tools"]]
    assert "rebrand_doctor" in tools
    assert "rebrand_source_scan" in tools


def test_verify_browser_real_chromium(tmp_path):
    page = tmp_path / "page.html"
    page.write_text("<!doctype html><html><head><title>New Name</title></head><body>clean</body></html>", encoding="utf-8")
    brand = _brand(tmp_path)
    r = run("verify-browser.py", "--url", f"file://{page}", "--brand", str(brand), "--json")
    data = json.loads(r.stdout)
    assert "checks" in data, f"expected real checks, got {data}"
    assert r.returncode == 0


def test_verify_browser_detects_old_brand(tmp_path):
    page = tmp_path / "page.html"
    page.write_text("<!doctype html><html><head><title>Old Name</title></head><body>Old Name</body></html>", encoding="utf-8")
    brand = _brand(tmp_path)
    r = run("verify-browser.py", "--url", f"file://{page}", "--brand", str(brand), "--json")
    data = json.loads(r.stdout)
    assert "checks" in data
    assert r.returncode == 1


def test_prune_gaps(tmp_path):
    gaps = tmp_path / "rebrand-gaps.md"
    gaps.write_text("# Gaps\n- [ ] open item\n- [x] resolved item\n", encoding="utf-8")
    r = run("prune-gaps.py", "--file", str(gaps))
    assert r.returncode == 0
    text = gaps.read_text()
    assert "resolved item" not in text
    assert "open item" in text


def test_retro_reads_git_log(tmp_path):
    root = tmp_path / "r"
    root.mkdir()
    subprocess.run(["git", "init", "-q"], cwd=root, check=True)
    subprocess.run(["git", "-c", "user.email=a@b.c", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "first commit"], cwd=root, check=True)
    r = run("retro.py", "--root", str(root))
    assert r.returncode == 0
    assert "first commit" in (root / "RETRO.md").read_text()


def test_skill_review_checks_frontmatter(tmp_path):
    bad = tmp_path / "SKILL.md"
    bad.write_text("# no frontmatter\n", encoding="utf-8")
    r = run("skill-review.py", "--skill", str(bad), "--json")
    data = json.loads(r.stdout)
    assert data["pass"] is False
    assert any("description" in i for i in data["issues"])


def test_ast_grep_rename(tmp_path):
    import shutil
    if not shutil.which("ast-grep"):
        return
    root = tmp_path / "r"
    root.mkdir()
    (root / "app.js").write_text('const OldName = 1;\nconsole.log(OldName);\n', encoding="utf-8")
    brand = _brand(tmp_path, old="OldName", new="NewName")
    r = run("rename-pack.py", "--brand", str(brand), "--root", str(root), "--mode", "apply", "--ast-grep", "--json")
    assert r.returncode == 0
    data = json.loads(r.stdout)
    assert "ast_grep_rename" in data
    assert "NewName" in (root / "app.js").read_text()


def test_binary_diff_help():
    r = run("binary-diff.py", "--help")
    assert r.returncode == 0
    assert "--before" in r.stdout


def test_benchmark_help():
    r = run("benchmark.py", "--help")
    assert r.returncode == 0
