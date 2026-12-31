# Loom

**Generate quilt** creates a 120 × 60 character grid locally. Sparse designs
leave space on the same square. **Invert** swaps black and white in the
preview, PNG and SVG without changing the artwork.

**Resolution** sets how many characters fill the square, from 8 × 4 to
240 × 120. Moving it redraws the current local quilt from the same seed and
style with fewer, larger or more, smaller characters. Below 70 columns there is
only room for one or two motifs, so the picture simplifies. Below 40,
it becomes coarse blocks of tone. New local quilts keep the
chosen resolution. OpenAI quilts are always 120 × 60.

**Characters** is the pool of symbols that local quilts draw with. Type to add
one, or delete one to remove it. Only characters that fit a single cell are
supported, so emoji are not. **Number of symbols** sets how many of the pool the
quilt uses. Each mark becomes the most similar symbol available, so the picture
keeps its shape. **Density** removes characters at
random, down to none at 0%. **Randomize symbols** redraws the current quilt with a random
choice instead. New quilts keep the pool, but go back to similar
symbols. **Reset characters** restores the defaults.

**Character style** and **Noise** change how the characters are drawn, not which
ones. **Scale** resizes each character inside its cell, which sets the space
between them. **Width** and **Height** stretch it, from 0.25 to 10 times.
**Weight** thickens or thins the strokes. **Noise** pushes characters off the
grid: **Noise strength** is how far, and **Noise scale** is the size of the waves. A small
scale jitters each character and a large one bends the whole picture. Both are
percentages of the picture, so the effect holds at any resolution. Like
**Invert**, these settings apply to every quilt, the PNG and the SVG. They are
not part of the TXT or JSON.

Every slider with a checkbox gets a new random value whenever a quilt is
generated. Clear the checkbox to keep a setting where it is. Extreme values are
possible but less likely.

Every group of controls starts folded. Loom remembers which were left open.

Copy or TXT gives the exact rows. PNG and SVG export a 1104 × 1104 image, or
larger above 120 columns so that the characters stay legible. JSON keeps
the full document and recipe. Earlier saved quilts and favorites remain
available. New quilts are usually wordless. About 1% have a short
[Symbiotica inscription](docs/text-native-quilt.md).

A worker generates and serializes each quilt. Generating again cancels pending
work. Cancellation and failures leave the last completed quilt available.
Downloads work even if browser storage fails.

## Prompted generation

Run `npm run dev` or `npm run preview` on localhost with `OPENAI_SECRET_KEY`
or `OPENAI_API_KEY` in the ignored `.env` file. The existing project ID is
optional. Restart after changes.

Choose **OpenAI**. GPT-6 Luna is the default paid model. The selector
orders general-purpose GPT-6 models by standard token rates and shows
the multiplier relative to Luna. The total is an estimate in US dollars
based on typical token counts. Actual usage varies with the drawing,
reasoning and cache writes. See [API pricing](https://developers.openai.com/api/docs/pricing).

Choose 1–4 panels and fill each prompt. Two or three panels run left to right.
Four form a 2 × 2 grid. Every panel uses the same model and method.
**Varied** chooses one composition style for the entire quilt.

- **Details first** starts with custom ASCII motifs, then composes them.
- **Layered** draws a program, then reviews its rendered rows.
- **Direct** draws the text in one pass.

Turn on **Unified scene** to spend one extra call on a single full-canvas
drawing. The selected model receives all the prompts and rendered panel rows
together. Leave the switch off for separate panels. To combine an existing
multi-panel print, open its saved quilt or JSON and choose **Unify current
panels** under OpenAI. This sends its original prompts and visible panel rows
for just one call at the currently selected model's rate.

If the final call fails or you cancel it, **Open panels** recovers the finished
panels for free. **Retry scene** sends those same panels and original prompts
for one paid call on the selected model. Nothing retries automatically.
Open and save the panels before reloading or starting another quilt.

In **Details first**, if a completed layout is invalid, Loom tries to repair
it locally. If that fails, it arranges the original motifs that fit in the panel.
Loom identifies recovered panels on screen and in JSON. Recovery adds no API calls.

Each panel costs one or two API calls. No automatic retries. Cancellation
can still incur costs for work already done. Apart from the optional scene call, each panel request shares only its own
prompt, generation instructions and draft or motifs with the provider.
JSON retains the prompts and any compiled drawing programs.

## Local variations

Choose **Local**. **Generate quilt** picks a new composition every time,
shuffling through the six styles. **Composition** shows the current one. Pick
another to redraw the same quilt in that style. The style also appears beside
the dimensions and in the exported JSON.

| Style | Composition |
| --- | --- |
| Offset | An off-centre subject with a counterweight or trailing silhouettes |
| Monument | A central figure or mirrored pair on a stepped base |
| Woodcut | A carved field of light, shadow and hatching |
| Sequence | A motif changing across a row or grid |
| Perspective | A receding procession or a view through nested openings |
| Quiet | A small isolated figure, sometimes reflected in water |

Choose **Reference** after **Save quilt** to draw from a saved print.
The six styles can focus on one or more intact groups separated by whitespace.
With **None**, each generation starts from a new procedural quilt.
**Original** keeps the previous generator, including the gentler rearrangement
of whole groups when a reference is selected. Saved originals stay unchanged.

The default local generator and static builds work without an API key.
Static hosts have no API route. LLM tools allow manual prompt and response
exchange in either environment.

## Local development

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
npm run preview
```

`lint` is TypeScript's no-emit check. The production build also checks types.
Sheol 0.2.0 is the actual private `@sheol/ui` dependency, pinned as a vendored
package; provenance and its hash are in [`vendor/README.md`](vendor/README.md).
React 19 and all existing tool versions are pinned to the pre-migration lockfile.
No Sheol source or component internals are copied into this app.

See [`docs/architecture.md`](docs/architecture.md) for generation boundaries and
[`docs/migration-validation.md`](docs/migration-validation.md) for migration QA.
Publication requires separate Loom-specific approval.
