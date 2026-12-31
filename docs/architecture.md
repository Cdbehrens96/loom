# Loom architecture

The visible artwork is `document.text.lines`. The procedural graph describes the composition and the semantic tree records provenance. Both are stored in JSON. Only the rows reach the preview, SVG, PNG and plain text.

## Generation and recovery

`randomRecipe` chooses a seed, subject, preset and topology together. New top-level documents use `QUILT_SIZE`. Internal child grids use their actual host dimensions. See [generation](generation-pipeline.md) for layout and motif selection.

`GenerationRunner` reuses an idle worker and terminates it on cancellation, timeout or replacement. The worker generates new quilts or validates imports and serializes the result. A request sequence guards against stale replies. File reads have a separate sequence because they can finish after another action. A failed request leaves the last completed document and its serialized JSON available for export.

The Zustand store loads the existing v2 workspace, including saved quilts and favorites. A debounced localStorage write wraps the serialized documents after paint. This synchronous browser operation can still cost time for large legacy collections. A failed storage write leaves the in-memory collection and downloads available.

## Presentation

The React preview and SVG export share cell metrics, column positions, baselines and monochrome inks. Each SVG text element preserves whitespace explicitly. PNG export rasterizes the SVG locally at its intrinsic dimensions, including the opaque background. Inversion is a workspace preference. A saved quilt's original palette stays in JSON for compatibility.

Sheol CSS loads once in `main.tsx`. The action column uses its public components. The optional LLM tools download a prompt and accept pasted responses.

## Prompted generation

The local Vite dev and preview servers install `/api/loom`. The GET response
lists available choices with the default first, or an empty list without a key.
POST accepts only a local, same-origin request with a short seed header and
a prompt up to 240 characters. The server checks the requested model against
its list and sets the instructions and token limit. It reads credentials
outside the browser bundle. This route is for a trusted local computer.
A hosted service would require authentication and a per-user spending limit.

In direct mode the worker submits the entire prompt and processes the response as a freeform
text drawing. The model has no catalog of allowed objects or layouts. Loom
converts isolated o, v and x marks to symbols and can blank one short label
in a larger drawing without moving neighboring cells. It rejects other words,
validates the character set, trims common margins, removes duplicate adjacent
rows only to resolve overflow and pads the drawing to the fixed grid.
Invalid responses leave the last completed quilt available. There is no
automatic retry. The local generation deadline is 15 seconds and the API
deadline is 90 seconds for direct drawing or 150 seconds total for layered drawing, with 5 seconds of worker headroom. The server aborts
the provider request when the connection closes.


## Panels and local variations

The worker schedules prompts in pairs. Each panel has a distinct seed and
a deadline of 90 seconds for Direct or 150 seconds for either two-pass method.
The worker only publishes a complete quilt. It assembles one 120 × 60 plate,
two 59 × 60 plates, three 38 × 60 plates or four 59 × 29 plates, with two
blank cells at each seam and one outer column on either side of a triptych.

Details first checks tagged placements individually and infers the order
of untagged triples. A completed layout can be recovered by restoring layer
headings or omitting one malformed command if a motif remains. If necessary
the server centers the largest first-pass motif and packs the others into
spaced rows. All candidates pass the same bounded renderer before leaving
the server. Incomplete responses and refusals stop before layout recovery.
The model manifest records recovered panel numbers, starting at 1.

For a unified scene the worker waits for every panel. It sends only the ordered
prompts and right-trimmed rows to the local scene endpoint, which checks the
panel dimensions, count, glyphs and prompt lengths before the extra call.
The selected model gets up to 8,192 output tokens and 150 seconds to compose a new
full-size program. No panel boundaries constrain that program. A separate
Unify current panels action splits an existing print using the same cell
origins and skips all panel generation. Both paths save the final program
and the original prompts. A failed or cancelled scene preserves the prior
completed artwork. Before the final call the worker sends a serialized
separate quilt to the app as an in-memory checkpoint. Opening this quilt
is local. Retrying uses the original panel rows and prompts for one new
scene request. Neither action runs automatically. Incomplete model responses
are rejected before rendering. The server records the stop reason and token
counts without logging the prompts or drawings.


The model list and standard-rate estimates are in `src/domain/drawing.ts`.
Direct allows 3,600 output tokens, Details first allows 2,300 then 3,600
and Layered allows 4,000 then 1,700 per panel. Estimates use sample token
budgets, independent of those output limits.

The local Composition control is independent of the paid style selector.
Varied draws from a shuffled deck and passes the concrete style to the worker.
The six styles in `localPrint.ts` compose a new 120 × 60 plate using the
entire source or groups separated by empty gutters. Smaller impressions
combine marks within each destination cell at the same font size. The
source is a saved quilt or a newly generated local quilt. The worker records
the resolved local style and optional reference ID in the generation manifest.

Original with a reference deserializes a saved copy in the worker. It aligns
the source at native cell scale and splits only at uninterrupted empty
gutters. Whole groups can trade places, shift or reflect within their allotted
space. A shared pattern re-inks fills across the print. The worker measures
clearance from existing marks and flood-fills from the edges to protect
enclosed spaces. Background strokes or one complete local motif must fit
within the remaining ink budget and clear the reference. If filtering leaves
no usable marks the worker uses a fresh local drawing. The manifest records
the source ID and variation version. No reference is included in an OpenAI request.

## Drawing programs

In Details first mode the server extracts labeled ASCII pieces, measures
them and passes the new pieces and their dimensions into layout. It expands
numbered placements into bounded stamps. No saved artwork enters the prompt.
Program modes support quadratic and cubic curves and elliptical motif repeats.


In Layered mode the first request produces an ordered
text program. The local server checks and renders it before making a second
request with the original subject, right-trimmed rows and numbered commands.
Layer titles are omitted. The model can keep the print, drop up to four commands
or propose up to four corrective strokes. Invalid edits revert to the draft.
The local check rejects edits affecting more than 35% of the original mark
count (minimum allowance of 32 cells) or adding over 15% plus 12 marks.
An interrupted or failed request leaves the previous completed document intact.
Checking the draft before the second request
avoids spending on unusable input. Both calls share a deadline and abort signal.

The optional `X-Loom-Style` selects a composition from the shared list in
`src/domain/printStyle.ts`. Without a selection, the seed chooses one. The
effective style is recorded in the manifest. The server supplies the art
direction without visual examples.

The server and browser worker share the same bounded interpreter in
`src/generation/layers.ts`. It writes single-cell marks directly to the grid.
A layer heading describes intent and never prints. Paths and polygons use
integer coordinate pairs. An unmatched trailing coordinate is ignored.
Filled polygons and ellipses can use repeating tiles, with commas transparent
and @ cutting through to black. A stamp places literal rows with transparent
spaces. Semicolons split rows. Repeats translate one command, and scatter uses
the document seed. Canvas edges clip off-page marks without recentring the print.

The second version of the interpreter adds centered seals, growing tiers,
tapered bands, waves, mirrored strokes, named textures and horizontal
displacement. A cut layer clears earlier ink within two columns and one row
of its marks. Strokes within that same layer remain intact. Split moves
both the ink and the layer mask. Repetitions and reflections cannot nest.

There is no execution of model code. Inputs are limited to 24,000 code units,
200 lines, 16 layers, 800 expanded commands, 32 copies per repeat and bounded
numeric operands. The worker renders the final program and serializes the result.
The program stays in `generationManifest.model.operationPlan` for provenance.
Loading a saved document only reads its existing text, never runs a program
and never calls the provider.
