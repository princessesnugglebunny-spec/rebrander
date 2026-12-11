# UI fidelity (replica)

Optional measurement engine for UI rebrands, vendored under
`vendor/replica/` (MIT, albertirgi/replica). It captures a reference UI into a
measured blueprint and scores a rebuild on layout, style, pixels and motion.

## Setup (once per machine)
```bash
npm install --prefix <skill>/vendor/replica/scripts
npx --prefix <skill>/vendor/replica/scripts playwright install chromium
```
Needs Node 20+, a Playwright browser (or Google Chrome), and `ffmpeg` for
video/GIF references. `doctor.py` reports what is missing. When no browser is
available the engine reports it and the pass is skipped, never faked as a pass.

## When to use
- **Verify a UI rebrand**: capture the original UI before rebranding, compare
  the rebranded UI at level `structure` (same layout, new brand) or `faithful`
  (feature port that must look the same).
- **Differentiate**: capture the source, then compare the new design at
  `structure` to prove the layout is inherited but the identity is not.
- Skip for non-UI targets (CLI, libraries, binaries).

## Levels and gates
| level | gates |
|---|---|
| `structure` | layout ≥ 90 · motion ≥ 85 |
| `faithful` | layout ≥ 95 · style ≥ 95 · pixels ≥ 85 · motion ≥ 90 |
| `exact` | layout ≥ 98 · style ≥ 98 · pixels ≥ 97 · motion ≥ 95 |

`compare` exits 0 on pass, 1 when not yet, 2 on error. Never lower the level to
get a pass, never edit `.replica/`, never embed reference screenshots.

## Loop
1. Capture: `node vendor/replica/scripts/replica.mjs capture <url|file> --out .replica/<name>/ref --selector "<css>"`
2. Read `ref/blueprint.md`; build from measurements, not memory.
3. Compare: `node vendor/replica/scripts/replica.mjs compare .replica/<name>/ref <clone url|file>`
4. Fix the top findings by gain, re-compare; stop at pass or after 8 rounds and
   report what remains.

MCP: `rebrand_ui_capture` and `rebrand_ui_compare` wrap the same commands.
