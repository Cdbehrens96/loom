# Loom architecture

The visible artwork is `document.text.lines`. The procedural graph describes the composition and the semantic tree records provenance. Both are stored in JSON. Only the rows reach the preview, SVG and plain text.

## Generation and recovery

`randomRecipe` chooses a seed, subject, preset and topology together. New top-level documents use `QUILT_SIZE`. Internal child grids use their actual host dimensions. See [generation](generation-pipeline.md) for layout and motif selection.

`GenerationRunner` reuses an idle worker and terminates it on cancellation, timeout or replacement. The worker generates new quilts or validates imports and serializes the result. A request sequence guards against stale replies. File reads have a separate sequence because they can finish after another action. A failed request leaves the last completed document and its serialized JSON available for export.

The Zustand store loads the existing v2 workspace, including saved quilts and favorites. A debounced localStorage write wraps the serialized documents after paint. This synchronous browser operation can still cost time for large legacy collections. A failed storage write leaves the in-memory collection and downloads available.

## Presentation

The React preview and SVG export share cell metrics, column positions, baselines and monochrome inks. Each SVG text element preserves whitespace explicitly. Inversion is a workspace preference. A saved quilt's original palette stays in JSON for compatibility.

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


## Layered Luna drawings

Only Luna accepts `X-Loom-Mode: layers`. The first request produces an ordered
text program. The local server checks and renders it before making a second
request with the original subject and 60 right-trimmed rows. Luna can answer
`KEEP` or add a finishing layer. Checking the draft before the second request
avoids spending on unusable input. Both calls share a deadline and abort signal.

The server and browser worker share the same bounded interpreter in
`src/generation/layers.ts`. It writes single-cell marks directly to the grid.
A layer heading describes intent and never prints. Paths and polygons use
integer coordinate pairs. An unmatched trailing coordinate is ignored.
Filled polygons and ellipses can use repeating tiles, with commas transparent
and @ cutting through to black. A stamp places literal rows with transparent
spaces. Semicolons split rows. Repeats translate one command, and scatter uses
the document seed. Canvas edges clip off-page marks without recentring the print.

There is no execution of model code. Inputs are limited to 24,000 code units,
200 lines, 16 layers, 800 expanded commands, 32 copies per repeat and bounded
numeric operands. The worker renders the final program and serializes the result.
The program stays in `generationManifest.model.operationPlan` for provenance.
Loading a saved document only reads its existing text, never runs a program
and never calls the provider.
