# Loom

Loom is a local, text-native generative art workspace for the Quilt Protocol.
Press **Generate quilt** to discover a new subject, seed, preset, topology and full
set of coherent generation controls. No parameter tuning is required. Artwork is
central; exports and the remaining actions live in one column. Section editing
and nested zoom are no longer part of the interface.

Generation and compact serialization run in a reusable browser worker. Pressing
Generate again terminates unfinished work and starts a fresh recipe. Cancel,
import, failures and timeouts preserve the last completed quilt. Browser storage
is optional: if unavailable, generation and file exports continue with feedback.

The character matrix is canonical: Quilt may break the grid, but it may never
break text. The primary renderer is a faithful monospaced text surface. Its fit
responds to desktop and narrow screens without wrapping or clipping rows; original
rows are available through copy and exports. Procedural palette contrast is at
least 4.5:1 against the generated background, without altering any character.

The action column offers text with a generation manifest, faithful SVG, complete
Quilt JSON, a setting-specific LLM continuation prompt, clipboard copy, browser
saves and JSON import. The LLM response bridge preserves character spacing while
removing Markdown fences. Earlier saved quilts and favorites remain available.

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
