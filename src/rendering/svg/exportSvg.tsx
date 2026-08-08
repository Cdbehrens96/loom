import type { QuiltDocument } from '../../domain/types';
import { lineToColorRuns } from '../palette';

function escapeXml(value: string): string { return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

export const SVG_CELL_METRICS = { cellWidth: 9, lineHeight: 18, fontSize: 15, ascent: 14, descent: 4, framePaddingX: 12, framePaddingY: 12 } as const;

/** The text baseline is explicitly placed inside each cell box: top and bottom margins are both framePaddingY. */
export function documentToSvg(document: QuiltDocument, monochrome = false): string {
  const metrics = SVG_CELL_METRICS;
  const contentWidth = document.text.width * metrics.cellWidth;
  const contentHeight = document.text.height * metrics.lineHeight;
  const width = contentWidth + metrics.framePaddingX * 2;
  const height = contentHeight + metrics.framePaddingY * 2;
  const baseline = metrics.framePaddingY + metrics.ascent;
  const rows = document.text.lines.map((line, rowIndex) => {
    const runs = monochrome ? [{ text: line, color: document.palette.foreground }] : lineToColorRuns(line, document.palette);
    let offset = 0;
    const rendered = runs.map((run) => {
      const x = metrics.framePaddingX + offset * metrics.cellWidth;
      const runLength = [...run.text].length;
      const runWidth = runLength * metrics.cellWidth;
      offset += runLength;
      if (!runLength) return '';
      return `<text x="${x}" y="${baseline + rowIndex * metrics.lineHeight}" textLength="${runWidth}" lengthAdjust="spacingAndGlyphs" fill="${escapeXml(run.color)}">${escapeXml(run.text)}</text>`;
    }).join('');
    return rendered;
  }).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="${escapeXml(document.palette.background)}"/><g xml:space="preserve" font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" font-size="${metrics.fontSize}px" font-variant-ligatures="none" letter-spacing="0">${rows}</g></svg>`;
}

export function documentToText(document: QuiltDocument): string { return document.text.lines.join('\n'); }
