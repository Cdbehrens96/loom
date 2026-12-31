import type { QuiltDocument } from '../../domain/types';
import { customResolution, inks, QUILT_SIZE } from '../../domain/format';

function escapeXml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export const SVG_CELL_METRICS = {
  cellWidth: 9,
  lineHeight: 18,
  fontSize: 15,
  ascent: 14,
  framePaddingX: 12,
  framePaddingY: 12,
} as const;
export const fontFamily = 'Menlo, Consolas, DejaVu Sans Mono, monospace';

const round = (value: number) => Math.round(value * 1000) / 1000;

export function plate(document: QuiltDocument) {
  const { text } = document;
  const custom = customResolution(document);
  // Coarse plates enlarge their characters to fill the standard square. Fine
  // plates enlarge the square, so exported characters stay legible.
  const ratio = custom ? QUILT_SIZE.canvasWidth / custom : 1;
  const cell = Math.max(1, ratio),
    frame = Math.max(1, 1 / ratio);
  const m = {
    cellWidth: SVG_CELL_METRICS.cellWidth * cell,
    lineHeight: SVG_CELL_METRICS.lineHeight * cell,
    fontSize: round(SVG_CELL_METRICS.fontSize * cell),
    ascent: SVG_CELL_METRICS.ascent * cell,
    framePaddingX: SVG_CELL_METRICS.framePaddingX * frame,
    framePaddingY: SVG_CELL_METRICS.framePaddingY * frame,
  };
  const cols = custom ?? Math.max(text.width, QUILT_SIZE.canvasWidth);
  const rows = custom ? text.height : Math.max(text.height, QUILT_SIZE.canvasHeight);
  const width = Math.round(cols * m.cellWidth + 2 * m.framePaddingX);
  const height = Math.round(rows * m.lineHeight + 2 * m.framePaddingY);
  // Center older, smaller documents without stretching their characters.
  const x = m.framePaddingX + ((cols - text.width) * m.cellWidth) / 2;
  const y = m.framePaddingY + ((rows - text.height) * m.lineHeight) / 2 + m.ascent;
  const positions = Array.from({ length: text.width }, (_, i) => round(x + i * m.cellWidth)).join(' ');
  return {
    width,
    height,
    viewBox: `0 0 ${width} ${height}`,
    fontSize: m.fontSize,
    positions,
    baseline: (i: number) => round(y + i * m.lineHeight),
  };
}

export function documentToSvg(document: QuiltDocument, inverted = false): string {
  const { width, height, viewBox, positions, baseline, fontSize } = plate(document);
  const { background, foreground } = inks(inverted);
  const rows = document.text.lines
    .map((line, i) => `<text x="${positions}" y="${baseline(i)}" style="white-space:pre">${escapeXml(line)}</text>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="${background}"/><g xml:space="preserve" style="white-space:pre;font-variant-ligatures:none" fill="${foreground}" font-family="${fontFamily}" font-size="${fontSize}px">${rows}</g></svg>`;
}

export function documentToText(document: QuiltDocument): string {
  return document.text.lines.join('\n');
}
