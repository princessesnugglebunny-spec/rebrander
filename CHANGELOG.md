# Changelog

All notable changes to Rebrander. Format: Keep a Changelog; SemVer.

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
