import type { QuiltDocument, TextRegionMetadata } from '../domain/types';

function bullets(values: string[]): string {
  return values.length ? values.map((value) => `- ${value}`).join('\n') : '- none recorded';
}

function regionBlock(region: TextRegionMetadata): string {
  const title = region.title ? `; title: ${region.title}` : '';
  return `### ${region.id}\n- role: ${region.semanticRole}${title}\n- bounds: x=${region.bounds.x}, y=${region.bounds.y}, width=${region.bounds.width}, height=${region.bounds.height}\n- border: ${region.borderMode}\n- locked: ${region.locked ? 'yes' : 'no'}\n\n\`\`\`text\n${region.localLines.join('\n')}\n\`\`\``;
}

function controlBlock(document: QuiltDocument): string {
  const controls = document.artDirection.controls;
  return [
    `- canvas: ${document.text.width} columns × ${document.text.height} rows`,
    `- density: ${controls.density}; text density: ${controls.textDensity}; compression: ${controls.textCompression}`,
    `- negative space: ${controls.negativeSpaceRatio}; panel variance: ${controls.regionSizeVariance}; asymmetry: ${controls.asymmetry}`,
    `- recursion depth: ${controls.recursionDepth}; macro-glyph frequency: ${controls.macroGlyphFrequency}; connector frequency: ${controls.connectorFrequency}`,
    `- borders: ${controls.borderFrequency}; palette size: ${controls.glyphPaletteSize}; emoji mode: ${controls.emojiMode ? 'on' : 'off'}; wordless mode: ${controls.wordlessMode ? 'on' : 'off'}`,
  ].join('\n');
}

/** Build a standalone, setting-specific continuation prompt from one Quilt document. */
export function quiltDocumentToPrompt(document: QuiltDocument): string {
  const semantic = document.semanticField;
  const relationships = document.text.relationships.length
    ? document.text.relationships.map((relationship) => `- ${relationship.fromId} ${relationship.relation} ${relationship.toId} with ${relationship.glyph}${relationship.cell ? ` at (${relationship.cell.x}, ${relationship.cell.y})` : ''}`).join('\n')
    : '- none recorded';
  const macros = document.text.macroGlyphs.length
    ? document.text.macroGlyphs.map((macro) => `- ${macro.kind} (${macro.bounds.width}×${macro.bounds.height}) filled with ${macro.fillGlyph}`).join('\n')
    : '- none recorded';
  const nested = document.text.nestedQuilts.length
    ? document.text.nestedQuilts.map((entry) => `- ${entry.id}: ${entry.semanticRole}, ${entry.bounds.width}×${entry.bounds.height} parent cells, child seed ${entry.document.seed}, child topology ${entry.document.topology.name}`).join('\n')
    : '- none recorded';
  const warnings = document.quality.warnings.length ? document.quality.warnings.map((warning) => `- ${warning.code}: ${warning.message} Advice: ${warning.advice}`).join('\n') : '- none recorded';
  const wordlessInstruction = document.artDirection.controls.wordlessMode
    ? 'Wordless mode is active. Do not introduce English words, titles, labels, Patchnotes, captions, or prose into the visible rows; use glyphs, borders, voids, rhythm, and relationships only.'
    : 'English fragments are permitted sparingly as semantic anchors, but never let prose overwhelm the glyph ecology.';

  return `QUILT CONTINUATION PROMPT
=========================

You are continuing a specific Quilt setting. Generate a new sibling Quilt that feels native to the same world while introducing a genuinely different composition. Treat the setting below as canon, not as a loose mood board.

NON-NEGOTIABLE OUTPUT CONTRACT
-----------------------------

- Produce a plain-text file named ${document.id}-continuation.txt.
- This is a file-creation task: use the host's file-writing, artifact, or attachment tool to create and return ${document.id}-continuation.txt.
- Write the character matrix into that file and attach the file to your response. Do not print the matrix as the response body.
- Do not return an explanation in chat, and do not put an explanation, analysis, preamble, conclusion, JSON wrapper, HTML, SVG, image, or Markdown code fence inside the file.
- Do not write "here is" or any other wrapper around the file or artwork.
- If file creation is unavailable, return exactly FILE_CREATION_UNAVAILABLE rather than pretending that an inline response is a .txt attachment.
- Every visible row must be horizontal text. All rows must have exactly the same character-cell width.

GOVERNING MEDIUM
-----------------

Quilt may break the grid, but it may never break text. The artwork must be an ordinary horizontal monospaced character matrix. Every visible character occupies exactly one integer character cell. Never rotate, skew, individually scale, or freely position a glyph. Do not use SVG geometry, blobs, gradients, floating symbols, emoji unless explicitly allowed, or arbitrary XY coordinates. Use rectangular panels, shared walls, opened borders, voids, bridges, nested rectangular Quilts, and matrix-built macro-glyphs.

RICHNESS AND ANTI-SPARSITY CONTRACT
-----------------------------------

The source piece is a setting reference, not a permission to produce a sparse wireframe. Make the new Quilt feel fully inhabited and semantically dense:

- Use at least 65% of the declared canvas width and height for meaningful marks, while preserving intentional voids.
- Target roughly 45–75% non-space cells unless the setting explicitly demands a monastic or deep-void treatment.
- Do not make a composition that is only four large empty boxes, a centered icon, or repeated identical panels.
- Every non-void region must contain a distinct internal rhythm: a glyph field, a border variation, a motif, a short semantic fragment, a macro-glyph, or a continuation from another region.
- Include at least three visibly different scale bands: a dominant field, supporting structures, and small residue/marginal marks.
- Include at least two of: a macro-glyph, nested miniature Quilt, opened border, shared wall, cross-panel bridge, interrupted pattern, or text/pattern overwriting.
- Vary panel widths and heights. Do not default to equal 2×2 or 3×3 boxes unless the topology specifically calls for disciplined repetition.
- Let motifs continue, transform, or answer one another across regions. Relationships must be visible in the rows, not merely described afterward.
- Use the full declared bounds sensibly. Do not leave a large unused lower half, oversized outer frame, or tiny artwork floating inside a giant empty canvas.
- If wordless mode is active, replace semantic prose with richer glyph syntax, density transitions, structured repetition, and relational marks rather than removing meaning.

PLAN INTERNALLY BEFORE WRITING THE FILE:

1. A concise semantic field describing the new work.
2. A topology and character-cell layout plan with integer bounds.
3. The final Quilt as horizontal text lines with identical declared width.
4. A concise Patchnote explaining the transformation.

Only the final Quilt text belongs in the returned .txt file. Keep the semantic field, layout reasoning, and Patchnote internal unless they are intentionally encoded as allowed text inside the artwork.

${wordlessInstruction}

EXISTING SETTING
----------------

- title: ${document.metadata.title}
- subject: ${document.metadata.subject}
- generation seed: ${document.seed}
- preset: ${document.generation.presetId}
- topology: ${document.topology.name} — ${document.topology.description}
- primary visual school: ${document.artDirection.primarySchool}
- secondary schools: ${document.artDirection.secondarySchools.join(', ') || 'none'}
- glyph dialect: ${document.text.glyphDialect}
- palette mood: ${document.artDirection.paletteMood}
- reading path: ${document.artDirection.readingPath}
- current Patchnote: ${document.metadata.patchnote}

SEMANTIC FIELD
--------------

Forces:
${bullets(semantic.forces)}

Tensions:
${bullets(semantic.tensions)}

Transformations:
${bullets(semantic.transformations)}

Materials:
${bullets(semantic.materials)}

Temporal states:
${bullets(semantic.temporalStates)}

Absences:
${bullets(semantic.absences)}

Motifs:
${bullets(semantic.motifs)}

Physical laws:
${bullets(semantic.physicalLaws)}

COMPOSITION CONTROLS
--------------------

${controlBlock(document)}

REGION ECOLOGY
--------------

${document.text.regionMetadata.map(regionBlock).join('\n\n') || 'No region metadata recorded.'}

RELATIONSHIPS
-------------

${relationships}

MACRO-GLYPHS
------------

${macros}

NESTED QUILTS
------------

${nested}

QUALITY ADVICE FROM THE SOURCE PIECE
------------------------------------

${warnings}

ALLOWED VISUAL VOCABULARY
-------------------------

Prefer ASCII punctuation, box drawing, density blocks such as ░▒▓█, arrows, mathematical relation marks, selected signal glyphs, and predictable dot textures. Keep the glyph dialect restrained and semantically consistent. Preserve negative space deliberately. Let one region establish hierarchy and let other regions support, echo, interrupt, or resist it.

CANONICAL SOURCE PIECE
----------------------

The following is the exact text-native artifact that established this setting. Study its rhythm, density, border logic, scale contrast, and relationship graph. Do not copy it mechanically; evolve it.

\`\`\`text
${document.text.lines.join('\n')}
\`\`\`

GENERATION BRIEF
----------------

Create a new deterministic-feeling Quilt from this setting. Change at least two structural traits—such as topology family, focal-region placement, panel spans, border openings, density distribution, motif repetition, macro-glyph kind, or nested placement—while retaining at least three semantic continuities from the source. Make it richer than the source in internal variation and semantic connectivity, not merely larger. Keep the result compact enough to paste into a Markdown code block and legible without color. Do not explain away violations: the character matrix itself is the artwork. Before returning the file, silently check that it is dense enough, uses its full bounds, has varied regions, contains visible relationships, and obeys the exact-width row contract.
`;
}
