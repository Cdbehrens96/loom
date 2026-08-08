# Text-native Quilt design note

Quilt may break the grid, but it may never break text.

That means the grid is not a visual prison. It is the shared physical law that lets borders rupture, panels span, motifs bridge, silence accumulate, and nested compositions remain copyable. A Quilt can be irregular in meaning while staying exact in character space.

The compiler is therefore the artistic seam: semantics decide what relationships matter, topology decides where rectangular fields can carry them, dialect decides which marks can recur, and `TextGrid` makes every visible decision concrete. Rendering only presents the already-composed rows.

If an effect cannot survive `documentToText(document)`, it is not part of the canonical Quilt.
