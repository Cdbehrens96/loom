# Quilt Studio text-native architecture

## Governing principle

> Quilt may break the grid, but it may never break text.

The character matrix is the artwork. Semantic generation may be rich and recursive upstream, but no renderer is allowed to reinterpret semantic nodes as arbitrary geometry.

```text
subject + seed + preset
          |
semantic field + dialect + relationships
          |
integer-cell topology plan
          |
TextGrid compiler
          |
TextQuiltDocument { width, height, lines[] }
          |
<pre> canvas / faithful SVG / plain-text export
```

## Boundaries

- `src/domain` owns `TextGrid`, width safety, serializable document types, and validation.
- `src/generation` interprets meaning, chooses schools/dialects, assigns glyph species, and chooses a text-safe topology.
- `src/compilation/textQuilt.ts` is the layout compiler. It allocates integer character-cell regions, draws borders and patterns, blits nested matrices, and records region metadata.
- `src/rendering/text` presents the canonical rows in a monospaced `<pre>`. Selection and semantic zoom are derived from character-cell coordinates.
- `src/rendering/svg/exportSvg.tsx` emits one SVG text row per canonical line. It is an export/presentation layer, never a source of geometry.
- `src/generation/mutations` mutates text regions, borders, bridges, dialects, macros, and recursion deterministically.
- `src/quality` evaluates row widths, safe glyphs, panel variance, textual void, border pressure, relationships, and nested legibility.
- `src/state` keeps parent/child document navigation, persistence, favorites, variants, locks, and history.

The older semantic `root` scene graph is retained as upstream inspectable provenance for v2 compatibility and history. It is not a visual source of truth and is never passed to the renderer. All visible work comes from `document.text.lines`.

`GenerationControls.wordlessMode` is a canonical composition choice, not a display filter. It suppresses generated English fragments and metadata rows before compilation, so the `<pre>` surface, copy action, plain-text export, JSON, and faithful SVG all agree.

The critic accepts recent documents when the gallery has them, allowing exact text-signature similarity to be surfaced as advice without preventing the user from keeping a repeated or deliberately serial work.

## Character grid

`TextGrid` uses integer `x`/`y` coordinates and one safe glyph per cell. It provides blank creation, cell reads/writes, text, horizontal/vertical lines, full and partial borders, fill/copy/clip, opaque and transparent blits, collision detection, merging, centered/aligned text, bounds validation, and exact-width line output.

`glyphWidth.ts` is deliberately conservative. The default dialect is ASCII, box drawing, block density, arrows, mathematical relations, selected signal/focus symbols, time marks, and predictable dot/Braille marks. Unsupported characters become `?` during text writes. Emoji require an explicit optional mode and never enter a default preset.

## Recursion and macro-glyphs

A nested Quilt is compiled into its own `TextQuiltDocument` and blitted into a rectangular parent interior. It is never raster-scaled. If the target is too small, the nested generator receives smaller integer dimensions and reduced depth/budget.

Macro-glyphs are matrix stencils (`x`, `diamond`, `eye`, `spiral`, `arrow`, `sigil`) filled with safe glyphs. Their strokes occupy ordinary character cells. Negative space inside a macro can hold a nested text Quilt when the bounds can support it.

## Migration

Version 1 documents described graphical normalized-bounds scenes and are not silently migrated. `deserializeDocument` rejects them with a legacy-format error so the application can regenerate from subject/seed rather than manufacture a misleading textual equivalent. V2 documents require `schemaVersion: '2.0'`, exact-width `text.lines`, integer region bounds, and recursively valid text nested documents.

## Optional language model

The local `interpretSubject` stage is the adapter seam for a future optional language model. Any adapter must return a `SemanticField`; it cannot emit renderer instructions or bypass the text compiler.
