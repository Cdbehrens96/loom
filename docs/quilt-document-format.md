# Quilt document format v2

V2 separates semantic provenance from the canonical text artifact.

```ts
type QuiltDocument = {
  schemaVersion: '2.0'
  id: string
  seed: string
  metadata: QuiltMetadata
  semanticField: SemanticField
  artDirection: ArtDirection
  palette: QuiltPalette
  glyphMaterials: GlyphMaterial[]
  glyphSpecies: GlyphSpecies[]
  topology: TopologyDefinition
  compositionPlan: CompositionPlan
  root: QuiltNode                 // semantic provenance; never rendered
  proceduralComposition?: ProceduralComposition // generation intent graph; never canonical
  text: TextQuiltDocument         // canonical artwork
  generation: GenerationRecord
  quality: QualityReport
  history: GenerationRecord[]
}
```

## Canonical text

```ts
type TextQuiltDocument = {
  schemaVersion: '2.0'
  id: string
  generationSeed: string
  width: number                   // character cells
  height: number                  // rows
  lines: string[]                 // exactly height rows, exactly width cells each
  semanticField: SemanticField
  regionMetadata: TextRegionMetadata[]
  relationships: TextRelationship[]
  glyphDialect: string
  nestedQuilts: TextNestedQuilt[]
  macroGlyphs: TextMacroGlyph[]
  generationHistory: GenerationRecord[]
}
```

`TextRegionMetadata.bounds` is `{ x, y, width, height }` with integer values. It may describe a full, partial, broken, implied, or borderless panel. It records local text lines for the inspector and a lock boundary for mutations.

`TextNestedQuilt.document` is a complete recursive `QuiltDocument`, including its own canonical rows. `TextMacroGlyph` records the stencil kind, bounds, and fill glyph; its visible representation is already present in `lines`.

## Serialization and export

`serializeDocument` preserves both semantic provenance and canonical text. `documentToText` returns `text.lines.join('\n')`; this is the source-of-truth export users can paste into a terminal, Markdown block, source file, or chat. `documentToSvg` emits complete rows at consistent baselines with `xml:space="preserve"`; it does not emit per-glyph geometry.

Loom's `.txt` action downloads the canonical artwork and a sibling `${id}.prompt.txt` page. The prompt is generated from the same document and includes the subject, semantic field, topology, controls, region ecology, relationships, nested Quilts, macro-glyphs, quality advice, richness requirements, and canonical source rows so another model can continue the setting without losing Quilt's text-native constraints. It explicitly requires a file-capable LLM to create and attach only a plain `.txt` artifact. Since an external chat surface may still return inline text, Loom also provides an `LLM → .txt` bridge that strips transport-only Markdown fences and downloads the pasted response while preserving artwork indentation.

Imported documents are validated as `unknown`. V1 graphical documents are explicitly rejected as legacy rather than silently reinterpreted. V2 validation checks exact row widths, curated one-cell glyph safety, integer region bounds, recursive nested documents, semantic safety limits, and node budgets.
