# Loom text-native architecture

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
composition DNA + hierarchical procedural graph
  grammars / structures / connections / motifs / ecology
          |
TextGrid compiler
          |
TextQuiltDocument { width, height, lines[] }
          |
<pre> canvas / faithful SVG / plain-text export
```

## Boundaries

- `src/domain` owns `TextGrid`, width safety, serializable document types, and validation.
- `src/generation` interprets meaning, chooses schools/dialects, assigns glyph species, chooses a text-safe topology, and builds the procedural composition.
- `src/generation/composition/dna.ts` creates one seeded composition genome: world archetype, grammar blend, orientation, symmetry, material laws, motif vocabulary, occupation, history, atmosphere, recursion, and safe dialect subsets.
- `src/generation/grammar/expand.ts` expands topology regions into bounded macro masses, meso structures, segments, voids, relationships, and recursive hosts. Every expansion is integer-cell aware and budgeted.
- `src/generation/motifs/library.ts` contains procedural, scale-aware motif primitives. Motifs carry preferred anchors and render only through safe one-cell stamps.
- `src/generation/ecology/surface.ts` populates existing structures with attached motifs, supported inhabitants, history scars, and subordinate atmospheric fields.
- `src/generation/passes/renderComposition.ts` resolves structural, connector, motif, habitat, surface, atmosphere, and recursive layers with explicit occupancy priorities before the final rows are emitted.
- `src/compilation/textQuilt.ts` is the layout compiler. It allocates integer character-cell regions, draws borders and patterns, blits nested matrices, and records region metadata.
- `src/rendering/text` presents the canonical rows in a monospaced `<pre>`. Selection and semantic zoom are derived from character-cell coordinates.
- `src/rendering/svg/exportSvg.tsx` emits one SVG text row per canonical line. It is an export/presentation layer, never a source of geometry.
- `src/generation/mutations` mutates text regions, borders, bridges, dialects, macros, and recursion deterministically.
- `src/quality` evaluates row widths, safe glyphs, panel variance, textual void, border pressure, relationships, nested legibility, silhouette, hierarchy, scale contrast, rhythm, motif coherence, structural integrity, detail distribution, inhabitance, material coherence, and novelty.
- `src/state` keeps parent/child document navigation, persistence, favorites, variants, locks, and history.

The older semantic `root` scene graph is retained as upstream inspectable provenance for v2 compatibility and history. It is not a visual source of truth and is never passed to the renderer. All visible work comes from `document.text.lines`.

`document.proceduralComposition` is the new generation-intent graph between semantic interpretation and text compilation. It is a flat, serializable graph with parent IDs and depth rather than a renderer scene graph: nodes describe masses, structures, segments, motifs, habitats, connectors, voids, subscenes, surfaces, and atmosphere. `CompositionDNA` keeps those local decisions coherent. The graph is advisory generation provenance; the canonical artifact remains `TextQuiltDocument`.

Complexity should emerge from composition, not from arbitrary glyph noise. Coherence across scales is more important than density at any one scale. A structure must exist before its surface ecology can inhabit it, and a motif must have an attachment anchor before it can become visible.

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

## Program space (Loom 3)

Coherence should constrain possibility, not replace possibility. The generator should choose a program, not a template. `CompositionDNA.genome` therefore resolves mostly orthogonal laws: silhouette, spatial growth, subdivision, attachment, connection, rhythm, symmetry, void grammar, scale distribution, material system, local dialect inheritance, recursion relationship, history operators, exception events, and a bounded surprise budget.

Silhouette candidates are generated deterministically from derived domain seeds and selected only at the macro stage. Growth and subdivision then construct integer-cell masses from reusable primitives. Voids can be generated first, carved later, or compete with matter. Relationships use support, root, threshold, path, signal, and tension routes rather than a mandatory center-to-center line. Local districts inherit the global dialect and mutate only a bounded subset of glyphs.

Rules create expectation. Exceptions create surprise. An exception is recorded in the genome and rendered as a meaningful event such as an aperture, missing floor, damaged symmetry, detached satellite, or deep recursive host. The critic keeps technical validity, aesthetic quality, and novelty as separate dimensions; structural fingerprints compare coarse occupancy, profiles, masses, centroids, motifs, recursion, and program choice for gallery diagnostics without making local generation depend on mutable gallery history.

`legacyPanelExpression` is resolved per generation. Legacy panel textures can be structural, subordinate, deliberately exposed, or disabled. This preserves useful borders and macro stencils while allowing freeform-growth and void-first compositions to hide the old rectangle lattice.

Presentation is downstream of the canonical rows. A palette is monochrome or an ordered 2–8 color density palette, selected from a procedural HSL-like model. `glyphDensity()` is a curated text metric; it never rasterizes a font and never changes a cell. Text runs and SVG text elements are only color/presentation wrappers around exact row content.

`generationManifest` stores the resolved controls, genome, signature, quality dimensions, seed, ID, and provenance. `documentToTextArtifact()` puts the human-readable JSON manifest below four blank rows; `document.text.lines` remains the artwork. JSON remains the full-fidelity artifact.

The optional refinement seam is server-only by design. `src/refinement/plan.ts` defines a bounded operation vocabulary and validates cell bounds. `src/server/refinementEndpoint.ts` accepts an injected model caller; no browser module reads or transports `OPENAI_SECRET_KEY`. A future Node adapter may read `OPENAI_MODEL` and credentials server-side and return a validated plan. Local generation remains independent and canonical.
