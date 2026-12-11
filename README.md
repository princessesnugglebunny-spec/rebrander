# Rebrander

Complete, verified rebrand of cloned software — from GitHub or website URLs to
a renamed, re-identified product — while keeping every usable feature intact.

**Values:** DRY · SRP · PRP (Plan-Refine-Propose) · RALPH (loop until done) ·
KISS · self-documenting function/class names with docstrings.

## Layout

- `agents/rebrander.md` — the Rebrander agent profile.
- `skills/rebrand/` — the skill: `SKILL.md`, `references/`, `templates/`,
  `scripts/` (deterministic runbooks), `tests/`, `install.sh`.

## Install

```bash
bash skills/rebrand/install.sh   # OpenCode + Claude Code mirrors
```

## Quick start

```bash
cd skills/rebrand
python3 scripts/inventory.py --root <repo>
python3 scripts/brand-replace.py --brand brand.json --root <repo> --dry-run
```

## Dependencies

Core is Python stdlib only. Optional tools unlock extra capability:

| Dependency | Unlocks |
|---|---|
| `git` | revert, merge-preflight, receipt/snapshots |
| `ripgrep` (`rg`) | fast `source-scan.py` path |
| `node` | `js-ast-rename.js` (acorn) |
| `ast-grep` | polyglot structural rename (`rename-pack.py --ast-grep`) |
| `libcst` | lossless Python AST rename |
| `jsonschema` | `brand.json` schema validation |
| `playwright` + chromium | `verify-browser.py` full checks (screenshots, overflow, console) |
| system chromium | `verify-browser.py` CLI fallback (DOM + title + brand strings) |
| ablation venv (`~/.local/share/rebrander/venv`) | `binary-diff.py`, deep `artifact-scan.py` |
| `npm` + Node 20 + Playwright browser/Chrome + `ffmpeg` | optional UI-fidelity engine (`vendor/replica`): capture a reference UI and score a rebuild on layout/style/pixels/motion |

`python3 scripts/doctor.py` reports what is present.

## Workflow

1. **Intake** — clone sources, classify (repo / website / binary).
2. **Breakdown** — `inventory.py` seeds `ANALYSIS.md`; annotate each row.
3. **Brainstorm** — cross-repo feature matrix in `BRAINSTORM.md`.
4. **PRP gate** — draft `PLAN.md` with `brand-replace.py --dry-run`/`--diff`
   preview; stop for explicit approval.
5. **Execute** — `brand-replace.py --apply`, then metadata/UI/docs/assets/config
   passes; `gen-assets.py`; `removal-log.py` for audit trail.
6. **RALPH loop** — build → test → lint → `source-scan.py` →
   `artifact-scan.py` → `binary-diff.py` → repeat until green.
7. **Report** — `report.py` (rubric score, removal log, gap ledger).

`rebrand-run.py` ties the pipeline together (`--fast`, `--resume`, `--capture`).

## Tests

```bash
cd skills/rebrand
PYTHONPATH=scripts python3 -m pytest tests/ -q
```

## License

MIT. See `skills/rebrand/LICENSE`.
