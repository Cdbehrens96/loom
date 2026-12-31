import { panelSize, type PanelCount, type DrawingMode } from '../domain/drawing';
import type { PrintStyle } from '../domain/printStyle';
import { isSafeGlyph } from '../domain/glyphWidth';
import { inscriptions } from '../domain/symbiotica';
import { extractTextArtifact } from '../export/textArtifact';
import { SeededRandom } from '../utils/seededRandom';

// A stray label or letter-shaped mark shouldn't shift the rest of the print.
function cleanMarks(art: string) {
  const marks: Record<string, string> = { o: '0', v: '↓', x: '╳' };
  const ink = art.replace(/\s/g, '').length;
  let erased = false;
  return art.replace(/[a-z]+/gi, (word) => {
    const mark = marks[word.toLowerCase()];
    if (word.length === 1 && mark) return mark;
    if (erased || word.length > 8 || ink < Math.max(100, word.length * 20)) return word;
    erased = true;
    return ' '.repeat(word.length);
  });
}

/** Preserve relative spacing. Center the result and only shorten runs of identical
 * rows when needed. Reject overflow instead of clipping unique content. */
export function fitDrawing(raw: string, seed: string, wordless: boolean, count: PanelCount = 1): string[] {
  const { width, height } = panelSize(count);
  const rows = cleanMarks(extractTextArtifact(raw))
    .replaceAll('\t', '    ')
    .split('\n')
    .map((line) => line.trimEnd());
  while (rows.length && !rows[0]) rows.shift();
  while (rows.length && !rows.at(-1)) rows.pop();
  if (rows.length < 3 || rows.join('').replace(/\s/g, '').length < 20)
    throw new Error('OpenAI returned an incomplete drawing.');
  const margin = Math.min(...rows.filter(Boolean).map((row) => row.search(/\S/)));
  const lines = rows.map((row) => row.slice(margin));
  for (let i = lines.length - 1; i > 0 && lines.length > height; i--) {
    if (lines[i] === lines[i - 1]) lines.splice(i, 1);
  }
  const span = Math.max(...lines.map((line) => [...line].length));
  if (span > width || lines.length > height) throw new Error(`Drawing exceeds ${width} × ${height}.`);
  if (
    lines.some((line) => /^ *```/.test(line) || /\p{L}/u.test(line)) ||
    lines.some((line) => [...line].some((c) => !isSafeGlyph(c)))
  )
    throw new Error('Drawing contains words or unsupported characters.');
  const matrix: string[] = Array(height).fill(' '.repeat(width));
  const top = Math.floor((height - lines.length) / 2);
  const pad = ' '.repeat(Math.floor((width - span) / 2));
  lines.forEach((line, i) => {
    matrix[top + i] = (pad + line).padEnd(width);
  });
  return inscribe(matrix, seed, wordless);
}

export function inscribe(matrix: string[], seed: string, wordless: boolean) {
  if (!wordless && !matrix[matrix.length - 1].trim()) {
    const width = matrix[0].length;
    const word = new SeededRandom(seed).pick(inscriptions);
    matrix[matrix.length - 1] = (' '.repeat(Math.floor((width - word.length) / 2)) + word).padEnd(width);
  }
  return matrix;
}

export async function requestDrawing(
  seed: string,
  prompt: string,
  model: string,
  mode: DrawingMode | 'scene',
  count: PanelCount,
  style?: PrintStyle,
  onRecovery?: () => void,
): Promise<string> {
  const layered = mode !== 'direct';
  const response = await fetch('/api/loom', {
    method: 'POST',
    body: prompt,
    headers: {
      'X-Loom-Seed': seed,
      'X-Loom-Model': model,
      'X-Loom-Mode': mode,
      'X-Loom-Panel': String(count),
      ...(layered && style ? { 'X-Loom-Style': style } : {}),
    },
  });
  const data = await response.json().catch(() => null);
  if (!data) throw new Error('OpenAI unavailable.');
  if (!response.ok || typeof data.drawing !== 'string' || data.model !== model || !!data.layered !== layered)
    throw new Error(data.error || 'OpenAI unavailable.');
  if (mode === 'motifs' && data.recovered === true) onRecovery?.();
  return data.drawing;
}
