# Text-native generation pipeline

Generation proceeds semantically before it becomes visible text.

1. **Interpret.** Convert a subject into invisible forces, tensions, transformations, materials, temporal states, absences, motifs, and physical laws.
2. **Direct.** Choose a seeded symbient, visual school blend, dialect, reading path, and controls.
3. **Relate.** Select concepts and transitions before placing any marks.
4. **Topology.** Produce an integer-cell plan using Classic Grid, Mosaic, Dominant Field, Nested, Broken Grid, Columnar, Horizontal Score, Atlas, or Palimpsest.
5. **Allocate.** Give regions integer bounds, panel spans, titles, border modes, hierarchy, and deliberate voids. Equal grids are one option, not the hidden universal model.
6. **Dialect.** Select a restrained safe glyph family. Emoji are off by default. Glyph width is curated, never guessed from arbitrary Unicode.
7. **Compose.** Write short text fragments and structured patterns into `TextGrid` regions. Repetition, density, whitespace, shared walls, border openings, and semantic bridges all remain horizontal rows. When `wordlessMode` is enabled, the compiler omits titles, concept fragments, headers, Patchnotes, and footer metadata so the visible rows contain glyph art only.
8. **Macro.** Optionally construct a macro-glyph as a stencil matrix filled by another safe glyph species.
9. **Nest.** Generate a complete child Quilt at integer dimensions, simplify it through smaller controls, and transparent-blit its rows into a parent interior.
10. **Compile.** Emit exact-width `TextQuiltDocument.lines`, region metadata, relationships, nested references, and macro metadata.
11. **Critique.** Warn about broken widths, unsafe glyphs, malformed borders, empty or overcrowded fields, repeated panels, weak hierarchy, invisible recursion, excessive prose/emoji, and weak relationships.
12. **Patch.** Keep a concise Patchnote and deterministic generation/mutation history.

## Diversity without graphical noise

Seeds vary width/height, conceptual region count, span distribution, border openings, pattern dialect, textual compression, macro-glyph kind, nested depth, connector placement, and semantic language. They do not vary character rotation, font scale, fractional placement, or decorative vector shapes.

## Mutation contracts

Regional mutations rewrite only unlocked character-cell regions. Topology rerolls and recursion depth changes may regenerate a complete document because their contract is structural; they still receive a derived mutation seed and append history. Locks are stored in `TextRegionMetadata` and are preserved by local mutations.
