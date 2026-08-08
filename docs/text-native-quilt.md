# Text-native Quilt design note

Quilt may break the grid, but it may never break text.

That means the grid is not a visual prison. It is the shared physical law that lets borders rupture, panels span, motifs bridge, silence accumulate, and nested compositions remain copyable. A Quilt can be irregular in meaning while staying exact in character space.

The compiler is therefore the artistic seam: semantics decide what relationships matter, topology decides where rectangular fields can carry them, dialect decides which marks can recur, and `TextGrid` makes every visible decision concrete. Rendering only presents the already-composed rows.

If an effect cannot survive `documentToText(document)`, it is not part of the canonical Quilt.

## Possibility and presentation

Coherence should constrain possibility, not replace possibility. The generator should choose a program, not a template. Large forms establish a world; medium forms explain construction; small forms reveal inhabitants. Repetition creates language. Exceptions create meaning. Whitespace is active matter.

The canonical artifact is still only `TextQuiltDocument { width, height, lines[] }`. The genome, critic report, palette, resolved controls, and provenance live beside it as metadata. TXT export adds four blank rows before `-- LOOM / GENERATION MANIFEST --`; copy returns only the canonical rows. JSON carries the complete reproduction manifest.

Color is presentation-only. Monochrome uses one foreground/background pair. Density mode maps a deterministic curated glyph-density table to an ordered palette of two to eight colors. Colored DOM spans and SVG text runs concatenate to the same rows, preserve character-cell advance, disable ligatures, and cannot create a new structural mark.

SVG uses explicit cell metrics and baseline placement. If `cellWidth`, `lineHeight`, `ascent`, and `descent` satisfy `ascent + descent = lineHeight`, the first baseline is `framePaddingY + ascent` and the last descender ends at `framePaddingY + height * lineHeight`; top and bottom margins are therefore equal by construction.

The normal interface is deliberately quiet: subject plus Generate is the primary action. Reusing the current seed on Generate automatically creates a new seed; the seed and resolved genome remain available in the expandable technical drawer and manifest for reproduction.
