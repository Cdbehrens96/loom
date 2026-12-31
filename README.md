# Loom

**Generate quilt** creates a 120 × 60 character grid locally. Sparse designs
leave space on the same square. **Invert** swaps black and white in the
preview and SVG without changing the artwork.

Copy or TXT gives the exact rows. SVG exports a 1104 × 1104 image. JSON keeps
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

Choose **OpenAI**, select GPT-6 Luna, GPT-5.4 mini or GPT-5.4, enter a phrase
and press **Generate quilt**. Luna is preselected unless you set `OPENAI_MODEL`.
Switching between **Local** and **OpenAI** preserves the prompt and costs nothing.
With Luna, **Layered · 2 passes** starts on. Luna writes a text drawing
program, then reviews the printed rows and adds finishing marks or keeps
the draft. Turn the switch off for the original single-pass drawing.
Both modes produce the same 120 × 60 text format.

Each OpenAI submission sends the phrase, drawing instructions and a seed
to the paid Responses API. Only the layered mode sends the current draft
back for review. Saved work and images stay local. The two passes allow
4,000 and 1,700 output tokens respectively. Direct drawing allows 3,600
tokens for Luna or 2,300 for other models. There are no automatic retries.
Cancellation can still incur costs for work already done. Saved JSON includes
the prompt and, for layered prints, the drawing instructions Luna returned.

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
