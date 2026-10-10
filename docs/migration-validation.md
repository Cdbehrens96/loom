# Sheol / one-press migration validation

## Result

Loom uses the real `@sheol/ui` 0.2.0 package (Button, Panel, Badge, TextField,
Dialog) from unmodified Sheol commit 371d22443abe4393bd2be1a4521a267692688749.
The package hash matches the earlier approved integration. No other site or
Sheol source was modified. One prominent Generate action samples a full recipe;
remaining controls share a single column. Narrow layouts keep that same primary
button fixed at the bottom. Section editing, selection, mutations and nested
navigation were removed from the app/store/renderer workflow; generation APIs
and serialized provenance remain compatible.

## Automated verification

- Pre-migration: 28 tests passed across 5 files.
- Migration: 36 tests passed across 8 files; TypeScript no-emit lint and production
  build passed. Tests cover 160 recipes, every control varying, all 16 presets,
  all 9 topology families, all 12 subjects, distinct text output, matrix/width
  validity, technical quality, palette contrast, import shape rejection,
  supersession/cancellation, startup/transfer/runtime/timeout failure recovery,
  blocked storage, malformed persistence and legacy saves/favorites.
- Existing generation, composition, export, wordless and text-grid tests remain
  passing. No generation/compiler algorithm was replaced.

## Mac browser verification

Local installed Google Chrome via Playwright, headless, production build:

- 20 sequential diverse generations with exact row-width/height invariants,
  12 rapid presses, and controlled cancellation preserving completed artwork.
- Keyboard generation, desktop/mobile layouts at 320/390/768/1440 px with no page
  overflow or clipped matrix width, always-visible narrow Generate button.
- Text/manifest, SVG, full JSON, prompt downloads; clipboard content matches rows;
  save/restore, valid import, invalid import preserves current artwork.
- Native Sheol dialog response validation, fenced text download preserving spaces,
  initial focus, Escape/focus return, and native focus containment at 320 px.
  Native browser chrome may receive Tab focus; inert background controls do not.
- Blocked storage reads and quota failures leave generation/export operational.
- Controlled worker startup and error callbacks preserve artwork and retry;
  delayed file reading cannot overwrite newer generation. Clipboard rejection
  gives an export fallback. Pagehide flush persists the current browser save.
- Actual-checkout root preview and a separate `/loom/` Pages-base build both passed four distinct generations and JSON downloads with no failed asset/worker requests. Screenshots: checkout-desktop.png and checkout-mobile.png; evidence: checkout-smoke.json.
- No uncaught page errors in the completed runs. Worker deadline is covered with
  a 100 ms injected deadline in unit tests; natural 15-second timeout was not seen.

Evidence directory on this Mac:
`/Users/shirishsarkar/Documents/Codex/2026-10-10/task-4/evidence/`

Screenshots: before-desktop.png, before-mobile.png, after-desktop.png,
after-mobile.png, after-tablet.png, mobile-dialog.png. Machine-readable results:
browser-qa.json, failure-qa.json, baseline.json, after-performance.json,
performance-summary.json. Sample exports and the QA scripts are in the task
workspace. Browser QA is local Chrome evidence, not Safari/Firefox or deployed QA.

## Performance evidence

Thirty matched seeds (`benchmark-0` through `benchmark-29`), same garden subject,
recursive preset, nested topology and original dimensions, dev builds in local
Mac Chrome at 1440×1000:

| Measurement | Median | Maximum |
| --- | ---: | ---: |
| Original synchronous store generation/evaluation/serialization/storage | 22.4 ms | 29.6 ms |
| New worker request dispatch on main thread | 0.1 ms | 0.2 ms |
| New completed-document store commit on main thread | <0.1 ms | 0.1 ms |
| Worker generation/serialization/delivery to callback | 15.0 ms | 30.0 ms |
| New commit to next animation-frame callback | 0.2 ms | 0.4 ms |

No main-thread task over 50 ms was observed in the matched post-migration run.
These are different timing boundaries: dispatch/commit improvement establishes
less synchronous UI blocking, not a claim that all generation/rendering is faster.
Worker timing includes cold startup for the first request. Individual fresh workers
initially had a 36.5 ms median delivery; idle-worker reuse measured 12.7–15.0 ms across repeat runs.
Animation-frame callback timing depends on frame phase and is not a GPU paint/render duration. No matched render-duration improvement is claimed. Rendering and storage still use the main thread; deferred compact persistence
still costs more for very large legacy saved collections. No production glitch
trace or Safari-specific performance measurement was available.

Reproduced before: a thrown browser storage write exception aborted the store's
Generate action. After: blocked reads/writes are guarded; completed artwork stays
available with a clear file-export fallback. Memoized rows avoid rebuilding the
same color-run tree on status-only updates; layout-effect fitting avoids a visible
post-paint sizing update. No blanket claim is made about unobserved glitchiness.

## Publication

This report records the local validation milestone before publication. Loom-specific
publication was explicitly approved afterward. The existing GitHub Pages workflow
publishes when main is pushed. Commit and fast-forward the validated migration to
main, verify the exact remote SHA, successful Actions/Pages deployment, and repeat
hosted export/worker/mobile checks. Deployment receipts belong in the task evidence.
The production build must use `--base=/loom/`.

The install-time npm audit reports three findings in the existing pinned toolchain
(Vitest/mocker and source-map-js); no dependency patch upgrades were included in
this UI migration. Audit detail is saved as evidence/dependency-audit.json.
