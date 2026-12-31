import type { QuiltDocument } from '../../domain/types';
import { DEFAULT_LOOK, noiseField, strokeFor, type Look } from '../../domain/look';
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

export function plate(document: QuiltDocument, look: Look = DEFAULT_LOOK) {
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
  // Stretch every character about the center of its own cell. The group is
  // scaled as a whole, so positions are divided by the same amounts.
  const { width: sx, height: sy, scale } = look;
  const middle = m.ascent - m.lineHeight / 2;
  const left = x + (m.cellWidth * (1 - scale * sx)) / 2;
  const base = y + middle * (scale * sy - 1);
  const columns = Array.from({ length: text.width }, (_, i) => left + i * m.cellWidth);
  const positions = columns.map((column) => round(column / sx)).join(' ');
  const baseline = (i: number) => round((base + i * m.lineHeight) / sy);

  // Offsets are measured against the plate, so a pattern survives a change of resolution.
  const strength = (look.noiseStrength / 100) * width;
  const across = noiseField(document.seed + '|noise-x'),
    down = noiseField(document.seed + '|noise-y');
  const feature = (look.noiseScale / 100) * width;
  function row(i: number) {
    if (!strength) return { x: positions, y: String(baseline(i)) };
    const xs: number[] = [],
      ys: number[] = [];
    const v = (y - middle + i * m.lineHeight) / feature;
    columns.forEach((column, j) => {
      const u = (x + (j + 0.5) * m.cellWidth) / feature;
      xs.push(round((column + strength * across(u, v)) / sx));
      ys.push(round((base + i * m.lineHeight + strength * down(u, v)) / sy));
    });
    return { x: xs.join(' '), y: ys.join(' ') };
  }
  const stroke = strokeFor(look.weight);
  return {
    width,
    height,
    viewBox: `0 0 ${width} ${height}`,
    fontSize: round(m.fontSize * scale),
    positions,
    baseline,
    row,
    transform: sx === 1 && sy === 1 ? undefined : `scale(${sx} ${sy})`,
    /** Bold strokes use the ink. Light ones paint the edges with the background. */
    stroke: stroke ? { width: round(Math.abs(stroke) * m.fontSize * scale), bold: stroke > 0 } : undefined,
  };
}

export function documentToSvg(document: QuiltDocument, inverted = false, look?: Look): string {
  const { width, height, viewBox, row, fontSize, transform, stroke } = plate(document, look);
  const { background, foreground } = inks(inverted);
  const rows = document.text.lines
    .map((line, i) => {
      const { x, y } = row(i);
      return `<text x="${x}" y="${y}" style="white-space:pre">${escapeXml(line)}</text>`;
    })
    .join('\n');
  const extra =
    (transform ? ` transform="${transform}"` : '') +
    (stroke
      ? ` stroke="${stroke.bold ? foreground : background}" stroke-width="${stroke.width}" stroke-linejoin="round"`
      : '');
  return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="${background}"/><g xml:space="preserve" style="white-space:pre;font-variant-ligatures:none" fill="${foreground}" font-family="${fontFamily}" font-size="${fontSize}px"${extra}>${rows}</g></svg>`;
}

export function documentToText(document: QuiltDocument): string {
  return document.text.lines.join('\n');
}
