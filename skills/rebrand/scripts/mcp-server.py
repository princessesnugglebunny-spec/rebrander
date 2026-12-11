"""MCP stdio server exposing rebrander tools and skill resources (SRP: serving only).

Read-only surface by design: no apply/toggle/revert/adopt tools. Mutating
runbooks stay behind the agent's human approval gate.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
SKILL_ROOT = SCRIPTS.parent
sys.path.insert(0, str(SCRIPTS))
import brand_tokens as bt  # noqa: E402

TOOLS = [
    {"name": "rebrand_doctor", "description": "Check environment", "inputSchema": {"type": "object", "properties": {}}},
    {"name": "rebrand_source_scan", "description": "Scan for leftover brand tokens", "inputSchema": {"type": "object", "properties": {"root": {"type": "string"}, "brand": {"type": "string"}}}},
    {"name": "rebrand_inventory", "description": "Inventory functions/classes of a repo", "inputSchema": {"type": "object", "properties": {"root": {"type": "string"}}, "required": ["root"]}},
    {"name": "rebrand_rubric", "description": "Score a rebrand 0-100", "inputSchema": {"type": "object", "properties": {"root": {"type": "string"}, "brand": {"type": "string"}}, "required": ["root", "brand"]}},
    {"name": "rebrand_report", "description": "Compile a final rebrand report", "inputSchema": {"type": "object", "properties": {"root": {"type": "string"}, "brand": {"type": "string"}, "out": {"type": "string"}}, "required": ["root", "brand", "out"]}},
    {"name": "rebrand_replace", "description": "Preview brand replacements (dry-run or diff; never applies)", "inputSchema": {"type": "object", "properties": {"root": {"type": "string"}, "brand": {"type": "string"}, "mode": {"type": "string", "enum": ["dry-run", "diff"]}}, "required": ["root", "brand"]}},
    {"name": "rebrand_artifact_scan", "description": "Scan built artifacts for leftover brand tokens", "inputSchema": {"type": "object", "properties": {"artifacts": {"type": "string"}, "brand": {"type": "string"}}, "required": ["artifacts"]}},
    {"name": "rebrand_merge_preflight", "description": "Check collisions before merging repos", "inputSchema": {"type": "object", "properties": {"repos": {"type": "array", "items": {"type": "string"}}}, "required": ["repos"]}},
    {"name": "rebrand_coupling_review", "description": "Find coupling/modernization findings", "inputSchema": {"type": "object", "properties": {"root": {"type": "string"}}, "required": ["root"]}},
    {"name": "rebrand_ui_capture", "description": "Capture a UI reference into a measured blueprint (replica)", "inputSchema": {"type": "object", "properties": {"target": {"type": "string"}, "out": {"type": "string"}, "selector": {"type": "string"}, "viewports": {"type": "string"}, "action": {"type": "string"}, "motion": {"type": "string"}}, "required": ["target", "out"]}},
    {"name": "rebrand_ui_compare", "description": "Score a UI rebuild against a captured reference (replica)", "inputSchema": {"type": "object", "properties": {"reference": {"type": "string"}, "clone": {"type": "string"}, "selector": {"type": "string"}}, "required": ["reference", "clone"]}},
]

RESOURCES = [
    {"uri": "rebrand://references/checklist.md", "name": "Rebrand checklist", "mimeType": "text/markdown", "path": SKILL_ROOT / "references" / "checklist.md"},
    {"uri": "rebrand://references/judge-look.md", "name": "Judge-look (visual review)", "mimeType": "text/markdown", "path": SKILL_ROOT / "references" / "judge-look.md"},
    {"uri": "rebrand://templates/plan.md", "name": "Plan template", "mimeType": "text/markdown", "path": SKILL_ROOT / "templates" / "plan.md"},
    {"uri": "rebrand://templates/brand.schema.json", "name": "brand.json schema", "mimeType": "application/json", "path": SKILL_ROOT / "templates" / "brand.schema.json"},
]


def _tool_result(rid, proc):
    """Wrap a completed subprocess as an MCP tool result."""
    return {"jsonrpc": "2.0", "id": rid, "result": {"content": [{"type": "text", "text": proc.stdout or proc.stderr}]}}


def _text(rid, text):
    """Wrap plain text as an MCP tool result."""
    return {"jsonrpc": "2.0", "id": rid, "result": {"content": [{"type": "text", "text": text}]}}


def _replica(rid, argv):
    """Run the vendored replica CLI, or explain what is missing."""
    script = SKILL_ROOT / "vendor" / "replica" / "scripts" / "replica.mjs"
    if shutil.which("node") is None:
        return _text(rid, "node is not installed. Install Node 20+ to use the UI fidelity engine.")
    if not script.exists():
        return _text(rid, f"replica is not vendored at {script}.")
    if not (script.parent / "node_modules").exists():
        return _text(rid, f"replica dependencies are not installed. Run: npm install --prefix {script.parent}")
    return _tool_result(rid, subprocess.run(["node", str(script), *argv], capture_output=True, text=True))


def _call_tool(rid, name, args):
    """Dispatch one tool call to its runbook (read-only tools only)."""
    py = sys.executable
    if name == "rebrand_doctor":
        return _tool_result(rid, subprocess.run([py, str(SCRIPTS / "doctor.py"), "--json"], capture_output=True, text=True))
    if name == "rebrand_source_scan":
        cmd = [py, str(SCRIPTS / "source-scan.py"), "--root", args["root"], "--json"]
        if args.get("brand"):
            cmd += ["--brand", args["brand"]]
        return _tool_result(rid, subprocess.run(cmd, capture_output=True, text=True))
    if name == "rebrand_inventory":
        return _tool_result(rid, subprocess.run([py, str(SCRIPTS / "inventory.py"), "--root", args["root"], "--json"], capture_output=True, text=True))
    if name == "rebrand_rubric":
        return _tool_result(rid, subprocess.run([py, str(SCRIPTS / "rubric-score.py"), "--root", args["root"], "--brand", args["brand"]], capture_output=True, text=True))
    if name == "rebrand_report":
        return _tool_result(rid, subprocess.run([py, str(SCRIPTS / "report.py"), "--root", args["root"], "--brand", args["brand"], "--out", args["out"]], capture_output=True, text=True))
    if name == "rebrand_replace":
        mode = "--diff" if args.get("mode") == "diff" else "--dry-run"
        return _tool_result(rid, subprocess.run([py, str(SCRIPTS / "brand-replace.py"), "--brand", args["brand"], "--root", args["root"], mode, "--json"], capture_output=True, text=True))
    if name == "rebrand_artifact_scan":
        cmd = [py, str(SCRIPTS / "artifact-scan.py"), "--artifacts", args["artifacts"], "--json"]
        if args.get("brand"):
            cmd += ["--brand", args["brand"]]
        return _tool_result(rid, subprocess.run(cmd, capture_output=True, text=True))
    if name == "rebrand_merge_preflight":
        return _tool_result(rid, subprocess.run([py, str(SCRIPTS / "merge-preflight.py"), "--repos", *args["repos"], "--json"], capture_output=True, text=True))
    if name == "rebrand_coupling_review":
        return _tool_result(rid, subprocess.run([py, str(SCRIPTS / "coupling-review.py"), "--root", args["root"], "--json"], capture_output=True, text=True))
    if name == "rebrand_ui_capture":
        argv = ["capture", args["target"], "--out", args["out"]]
        for flag in ("selector", "viewports", "action", "motion"):
            if args.get(flag):
                argv += [f"--{flag}", args[flag]]
        return _replica(rid, argv)
    if name == "rebrand_ui_compare":
        argv = ["compare", args["reference"], args["clone"]]
        if args.get("selector"):
            argv += ["--selector", args["selector"]]
        return _replica(rid, argv)
    return {"jsonrpc": "2.0", "id": rid, "error": {"code": -32601, "message": "unknown tool"}}


def handle(req):
    """Handle one JSON-RPC request and return a response dict."""
    method = req.get("method")
    rid = req.get("id")
    if method == "initialize":
        return {"jsonrpc": "2.0", "id": rid, "result": {"protocolVersion": "2024-11-05", "capabilities": {"tools": {}, "resources": {}}, "serverInfo": {"name": "rebrander", "version": bt.get_version()}}}
    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": rid, "result": {"tools": TOOLS}}
    if method == "tools/call":
        params = req.get("params", {})
        return _call_tool(rid, params.get("name"), params.get("arguments", {}))
    if method == "resources/list":
        resources = [{k: r[k] for k in ("uri", "name", "mimeType")} for r in RESOURCES]
        return {"jsonrpc": "2.0", "id": rid, "result": {"resources": resources}}
    if method == "resources/read":
        uri = req.get("params", {}).get("uri")
        for resource in RESOURCES:
            if resource["uri"] == uri:
                try:
                    text = resource["path"].read_text(encoding="utf-8")
                except OSError as exc:
                    return {"jsonrpc": "2.0", "id": rid, "error": {"code": -32603, "message": str(exc)}}
                return {"jsonrpc": "2.0", "id": rid, "result": {"contents": [{"uri": uri, "mimeType": resource["mimeType"], "text": text}]}}
        return {"jsonrpc": "2.0", "id": rid, "error": {"code": -32602, "message": f"unknown resource: {uri}"}}
    if method == "notifications/initialized":
        return None
    return {"jsonrpc": "2.0", "id": rid, "error": {"code": -32601, "message": "method not found"}}


def main() -> int:
    """Run the stdio loop."""
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
        except json.JSONDecodeError:
            continue
        resp = handle(req)
        if resp is not None:
            sys.stdout.write(json.dumps(resp) + "\n")
            sys.stdout.flush()
    return 0


if __name__ == "__main__":
    sys.exit(main())
