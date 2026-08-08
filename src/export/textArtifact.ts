/**
 * Convert a response copied from an LLM chat into the plain text artifact the
 * user asked for. Markdown fences are transport noise; character-cell spaces
 * inside the artwork are deliberately preserved.
 */
export function extractTextArtifact(response: string): string {
  const normalized = response.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const fenced = normalized.match(/(?:^|\n)[ \t]*```(?:text|txt|plaintext)?[ \t]*\n([\s\S]*?)\n[ \t]*```[ \t]*(?:\n|$)/i);
  const artifact = fenced ? fenced[1] : normalized;
  return artifact.replace(/^\n+|\n+$/g, '');
}

export function ensureTextFilename(filename: string, fallback = 'quilt-llm-output.txt'): string {
  const safe = filename.trim().replace(/[\\/:*?"<>|\u0000-\u001F]/g, '-').replace(/\s+/g, '-');
  if (!safe) return fallback;
  return /\.txt$/i.test(safe) ? safe : `${safe.replace(/\.[^.]+$/, '')}.txt`;
}
import type { QuiltDocument } from '../domain/types';

export function documentToTextArtifact(document: QuiltDocument): string {
  const manifest = document.generationManifest ?? { schemaVersion: '1.0', generatorVersion: 'unknown', documentId: document.id, seed: document.seed, subject: document.metadata.subject, provenance: document.metadata.createdBy, resolvedControls: document.artDirection.controls, structuralSignature: document.proceduralComposition?.signature, quality: document.quality };
  return `${document.text.lines.join('\n')}\n\n\n\n-- LOOM / GENERATION MANIFEST --\n${JSON.stringify(manifest, null, 2)}`;
}
