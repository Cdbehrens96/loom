import type { QuiltDocument } from '../../domain/types';

function escapeXml(value: string): string { return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

/** Faithful export: one SVG text row per canonical character row, never one freeform glyph per node. */
export function documentToSvg(document: QuiltDocument): string {
  const fontSize = 15;
  const lineHeight = 18;
  const charWidth = 9;
  const width = document.text.width * charWidth + 24;
  const height = document.text.height * lineHeight + 24;
  const rows = document.text.lines.map((line, index) => `<text x="12" y="${20 + index * lineHeight}" xml:space="preserve">${escapeXml(line)}</text>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#11100f"/><g fill="#ece6db" font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" font-size="${fontSize}px" font-variant-ligatures="none" letter-spacing="0">${rows}</g></svg>`;
}

export function documentToText(document: QuiltDocument): string { return document.text.lines.join('\n'); }
