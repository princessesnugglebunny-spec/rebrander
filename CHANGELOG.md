# Changelog

All notable changes to Rebrander. Format: Keep a Changelog; SemVer.

## [1.3.0] - 2026-12-11

### Added
- Vendored the replica UI-fidelity engine (MIT, albertirgi/replica) under
  `skills/rebrand/vendor/replica/` with its license.
- `references/ui-fidelity.md`: setup, levels/gates, capture/compare loop.
- MCP tools `rebrand_ui_capture` and `rebrand_ui_compare` (read-only wrappers;
  they fail with a setup message when node, dependencies or a browser are
  missing, never a fake pass).
- `doctor.py` checks for npm, ffmpeg, the vendored engine and its dependencies.
- SKILL.md RALPH step includes the optional UI compare.

## [1.2.0] - 2026-12-08

### Added
- MCP read-only tools: `rebrand_replace` (dry-run/diff), `rebrand_artifact_scan`,
  `rebrand_merge_preflight`, `rebrand_coupling_review` alongside doctor,
  source-scan, inventory, rubric and report.
- MCP resources: rebrand checklist, judge-look, plan template and brand schema.
- Real fixture tests for `binary-diff.py` (compiled pre/post binaries) and
  `benchmark.py` (two-repo run with CSV summary).

### Fixed
- `brand-replace.py --apply --json` appended a receipt line after the JSON
  payload, breaking machine parsers (found via the benchmark fixture).

## [1.1.0] - 2026-12-08

### Added
- Merged profile expansions: quality contract, config loading (`.rebranderrc`),
  transactional apply with rollback, parallel inventory, deep artifact scan.
- New runbooks: `cache`, `source-scan`, `report`, `baseline`, `derive-checks`,
  `adopt`, `rebrand-run`, `doctor`, `coupling-review`, `differentiate`,
  `toggle`, `verify-browser`, `mcp-server`, `capture`, `compare-captures`,
  `prune-gaps`, `retro`, `skill-review`.
- `brand-replace.py`: `--workers`, `--incremental`, `--cache-file`,
  `--max-file-size`, `--idempotent-check`, receipt output.
- `rubric-score.py`: `--auto` (runs build/test from config).
- `rename-pack.py`: `--check`, `--ast-grep` (all token pairs, per language).
- `rebrand-run.py`: `--fast`, `--resume`, `--capture`, `--prune`, `--skill-review`.
- Modes (Focused/Comprehensive/Exhaustive) and evidence labels in SKILL.md.
- Integration tests: MCP server, real chromium verification, pruning, retro,
  skill review, ast-grep rename.

### Changed
- SKILL.md body reduced to fit the 80-line context budget with trigger-rich
  description; VERSION centralized via `brand_tokens.get_version()`.
- CI workflows moved to the repository root so they actually run.

### Fixed
- `verify-browser.py` falls back to system chromium (DOM/title/brand checks)
  when playwright cannot drive a browser, and skips cleanly otherwise.
