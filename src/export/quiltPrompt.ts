import type { QuiltDocument } from '../domain/types';

export function quiltDocumentToPrompt(document: QuiltDocument) {
  const { width, height, lines } = document.text;
  return `Create a companion quilt as a plain-text file named "companion.txt".
Do not return an explanation. If file creation is unavailable, return only one fenced text block.

SEMANTIC FIELD
${document.metadata.subject} / ${document.topology.name}

Keep exactly ${height} lines of ${width} single-cell characters, including spaces.
Use monochrome ASCII and box drawing. No labels, captions, prose, emoji or tabs.
Carry one figure from the source through a visible transformation. Give it a different
role in each panel. Vary the silhouettes and leave intentional gaps. Separate adjacent
panels with one cell for a transition such as →, ↕ or ∴.

Source quilt
${lines.join('\n')}`;
}
