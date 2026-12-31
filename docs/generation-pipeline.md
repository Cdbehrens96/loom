# Generation pipeline

1. Resolve the subject, preset, controls and seed in the worker. The top-level grid measures 120 × 60 cells. Presets influence occupancy, framing and motif selection.
2. In `topologies/text.ts`, repeated letters represent rectangular spans and dots reserve empty cells. Vary the proportions and orientation. Reserve one cell between neighbors and record a single transition at the center of their shared edge.
3. In `grammar/expand.ts`, choose a lead motif and supporting figures from the subject vocabulary. Wide and tall regions favor silhouettes that fit their proportions. A supporting region can hold a smaller, wordless document. Its rows are copied intact into the parent. The semantic tree references its ID so JSON stores the full child only once.
4. In `motifs/library.ts`, draw each figure in a separate text grid. Available cells determine the number of ribs, branches, floors and other details. Figures share a face within each composition. Scatter small marks outside their silhouettes.
5. Dense and monumental compositions can use `motifs/colony.ts`. In these, open towers, filled hives and suspended figures share a field without frames. Cables extend from the transitions to the nearest occupied cells. Repeated masks use different numbers of cells at the same font size.
6. In `compilation/textQuilt.ts`, combine the local grids, frames and links. About one random recipe in 100 places a single Symbiotica word on the reserved bottom row. Capture each region's final text and emit the complete matrix.
7. Evaluate quality and store the recipe, generator version and structural signature in the JSON manifest. Saved rows remain authoritative across generator revisions.

To add a layout, keep each letter contiguous and rectangular. Check for overlaps, glyph substitutions and broken nested grids with `npm test`. Inspect a gallery in a browser as well. Numeric quality scores cannot establish legibility or visual interest.
