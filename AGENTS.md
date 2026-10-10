# Loom implementation contract

Read `node_modules/@sheol/ui/docs/style-guide.md`, `usage.md`, and `integration.md`
before UI edits. Use the actual public `@sheol/ui` exports and import its CSS once
at the root. Compose app layout with documented tokens; preserve component internals.
Vendored Sheol 0.2.0 is unmodified source commit
371d22443abe4393bd2be1a4521a267692688749 (see vendor/README.md).

The canonical artwork is `document.text.lines`, never arbitrary graphical geometry.
One Generate quilt action randomizes the entire coherent recipe. All other actions
belong in the single action column. Do not reintroduce section editing or zoom.
Keep generation/serialization off the main thread, cancel superseded work, and
preserve the last completed quilt on cancellation/failure. Preserve legacy saved
quilts and favorites. Browser storage failure must not prevent local generation/export.

Run npm run lint, npm test, npm run build, and desktop/mobile browser QA. Check
repeated generation, text invariants, exports, keyboard access and failure recovery.
Do not deploy or push without Loom-specific authorization.
