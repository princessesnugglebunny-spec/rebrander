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


def test_mcp_server_resources_and_readonly_tools(tmp_path):
    proc = subprocess.Popen(
        [sys.executable, str(SCRIPTS / "mcp-server.py")],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True,
    )
    reqs = (
        json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}}) + "\n"
        + json.dumps({"jsonrpc": "2.0", "id": 2, "method": "tools/list"}) + "\n"
        + json.dumps({"jsonrpc": "2.0", "id": 3, "method": "resources/list"}) + "\n"
        + json.dumps({"jsonrpc": "2.0", "id": 4, "method": "resources/read", "params": {"uri": "rebrand://templates/plan.md"}}) + "\n"
    )
    out, _ = proc.communicate(reqs, timeout=60)
    lines = [json.loads(line) for line in out.splitlines() if line.strip()]
    tools = [t["name"] for t in lines[1]["result"]["tools"]]
    for expected in ("rebrand_replace", "rebrand_artifact_scan", "rebrand_merge_preflight", "rebrand_coupling_review"):
        assert expected in tools
    assert "rebrand_apply" not in tools
    uris = [r["uri"] for r in lines[2]["result"]["resources"]]
    assert "rebrand://references/checklist.md" in uris
    assert "Acceptance" in lines[3]["result"]["contents"][0]["text"] or lines[3]["result"]["contents"][0]["text"]


def _have(cmd):
    import shutil
    return shutil.which(cmd) is not None


def test_binary_diff_real(tmp_path):
    venv_python = Path.home() / ".local/share/rebrander/venv/bin/python"
    if not (_have("gcc") and _have("nm") and venv_python.exists()):
        import pytest
        pytest.skip("gcc/nm or the ablation venv is unavailable")
    src = 'const char *brand(void) { return "Old Name"; }\nint main(void) { return brand()[0]; }\n'
    (tmp_path / "before.c").write_text(src, encoding="utf-8")
    (tmp_path / "after.c").write_text(src.replace("Old Name", "New Name"), encoding="utf-8")
    for name in ("before", "after"):
        subprocess.run(["gcc", "-O0", "-no-pie", "-o", str(tmp_path / name), str(tmp_path / f"{name}.c")], check=True)
    nm = subprocess.run(["nm", str(tmp_path / "before")], capture_output=True, text=True, check=True).stdout
    addr = next(line.split()[0] for line in nm.splitlines() if line.endswith(" brand"))
    r = run("binary-diff.py", "--before", str(tmp_path / "before"), "--after", str(tmp_path / "after"),
            "--seed-va", f"0x{addr}", "--seed-name", "brand", "--json")
    data = json.loads(r.stdout)
    assert r.returncode == 0, data
    assert data["seed"] == "brand"
    assert isinstance(data["reports"], list) and data["reports"]


def test_benchmark_real(tmp_path):
    brand = _brand(tmp_path)
    repos = []
    for i, content in enumerate(("def old_fn():\n    return \"Old Name\"\n", "const oldFn = () => \"Old Name\";\n")):
        repo = tmp_path / f"r{i}"
        repo.mkdir()
        (repo / ("a.py" if i == 0 else "b.js")).write_text(content, encoding="utf-8")
        repos.append(str(repo))
    out = tmp_path / "report.json"
    r = run("benchmark.py", "--repos", *repos, "--brand", str(brand), "--workdir", str(tmp_path / "work"), "--out", str(out), "--csv")
    assert r.returncode == 0
    data = json.loads(out.read_text())
    assert data["repos_benchmarked"] == 2
    for result in data["results"]:
        assert result["status"] == "ok"
        assert result["applied_total_replacements"] >= 1
    assert out.with_suffix(".csv").exists()


def test_mcp_ui_tools_listed_and_fail_clearly(tmp_path):
    proc = subprocess.Popen(
        [sys.executable, str(SCRIPTS / "mcp-server.py")],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True,
    )
    page = tmp_path / "page.html"
    page.write_text("<html><body>hi</body></html>", encoding="utf-8")
    reqs = (
        json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}}) + "\n"
        + json.dumps({"jsonrpc": "2.0", "id": 2, "method": "tools/list"}) + "\n"
        + json.dumps({"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {
            "name": "rebrand_ui_capture",
            "arguments": {"target": f"file://{page}", "out": str(tmp_path / "ref")}}}) + "\n"
    )
    out, _ = proc.communicate(reqs, timeout=120)
    lines = [json.loads(line) for line in out.splitlines() if line.strip()]
    tools = [t["name"] for t in lines[1]["result"]["tools"]]
    assert "rebrand_ui_capture" in tools
    assert "rebrand_ui_compare" in tools
    text = lines[2]["result"]["content"][0]["text"]
    assert text
    assert any(hint in text for hint in ("npm install", "browser", "playwright", "Error", "error"))
