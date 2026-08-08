import type { AttachmentAnchor, CompositionMaterial, ProceduralNode, Seed } from '../../domain/types';
import { sanitizeGlyph } from '../../domain/glyphWidth';
import { deriveSeed, SeededRandom } from '../../utils/seededRandom';

export type MotifVariant = 'micro' | 'small' | 'medium';
export type MotifCell = { x: number; y: number; glyph: string; layer: 'motif' | 'inhabitant' | 'surface' };
export type MotifDefinition = { id: string; family: string; preferredAnchors: AttachmentAnchor[]; materials: CompositionMaterial[]; minimum: { width: number; height: number } };

export const MOTIF_LIBRARY: MotifDefinition[] = [
  { id: 'window', family: 'window', preferredAnchors: ['interior', 'opening'], materials: ['stone', 'metal', 'wood'], minimum: { width: 3, height: 3 } },
  { id: 'arch', family: 'arch', preferredAnchors: ['top', 'opening'], materials: ['stone', 'bone'], minimum: { width: 5, height: 3 } },
  { id: 'root', family: 'root', preferredAnchors: ['bottom', 'base', 'cavity'], materials: ['root', 'stone', 'sediment'], minimum: { width: 3, height: 3 } },
  { id: 'branch', family: 'branch', preferredAnchors: ['top', 'left', 'right'], materials: ['root', 'wood', 'bone'], minimum: { width: 3, height: 3 } },
  { id: 'conduit', family: 'conduit', preferredAnchors: ['left', 'right', 'path'], materials: ['metal', 'signal', 'stone'], minimum: { width: 3, height: 2 } },
  { id: 'relay', family: 'relay', preferredAnchors: ['interior', 'platform'], materials: ['metal', 'signal'], minimum: { width: 3, height: 3 } },
  { id: 'shrine', family: 'shrine', preferredAnchors: ['base', 'cavity', 'platform'], materials: ['stone', 'paper', 'signal'], minimum: { width: 5, height: 4 } },
  { id: 'dwelling', family: 'dwelling', preferredAnchors: ['platform', 'base'], materials: ['wood', 'stone', 'paper'], minimum: { width: 5, height: 3 } },
  { id: 'strata', family: 'strata', preferredAnchors: ['bottom', 'left', 'right'], materials: ['sediment', 'stone'], minimum: { width: 4, height: 2 } },
  { id: 'crack', family: 'crack', preferredAnchors: ['exterior', 'corner', 'interior'], materials: ['stone', 'bone', 'sediment'], minimum: { width: 2, height: 3 } },
  { id: 'figure', family: 'figure', preferredAnchors: ['platform', 'ledge', 'path'], materials: ['stone', 'metal', 'root', 'paper'], minimum: { width: 1, height: 3 } },
  { id: 'colony', family: 'colony', preferredAnchors: ['cavity', 'interior'], materials: ['bone', 'root', 'water'], minimum: { width: 3, height: 2 } },
  { id: 'antenna', family: 'antenna', preferredAnchors: ['peak', 'top'], materials: ['metal', 'signal'], minimum: { width: 3, height: 4 } },
  { id: 'star', family: 'star', preferredAnchors: ['exterior', 'top'], materials: ['signal', 'water', 'paper'], minimum: { width: 1, height: 1 } },
];

const findDefinition = (family: string): MotifDefinition => MOTIF_LIBRARY.find((entry) => entry.family === family) ?? MOTIF_LIBRARY[0];

function put(cells: MotifCell[], x: number, y: number, glyph: string, layer: MotifCell['layer'], bounds: ProceduralNode['bounds'], dialect: string[]): void {
  if (x < 0 || y < 0 || x >= bounds.width || y >= bounds.height) return;
  const options = dialect.length ? dialect : ['#'];
  cells.push({ x: bounds.x + x, y: bounds.y + y, glyph: sanitizeGlyph(glyph || options[0]), layer });
}

function drawFrame(cells: MotifCell[], bounds: ProceduralNode['bounds'], dialect: string[], layer: MotifCell['layer']): void {
  if (bounds.width < 2 || bounds.height < 2) return;
  const horizontal = dialect.includes('-') ? '-' : '─';
  const vertical = dialect.includes('|') ? '|' : '│';
  for (let x = 0; x < bounds.width; x += 1) { put(cells, x, 0, horizontal, layer, bounds, dialect); put(cells, x, bounds.height - 1, horizontal, layer, bounds, dialect); }
  for (let y = 1; y < bounds.height - 1; y += 1) { put(cells, 0, y, vertical, layer, bounds, dialect); put(cells, bounds.width - 1, y, vertical, layer, bounds, dialect); }
}

export function renderMotif(node: ProceduralNode, seed: Seed, dialect: { structural: string[]; ornament: string[]; inhabitant: string[] }): MotifCell[] {
  const family = node.motifFamily ?? 'window';
  const random = new SeededRandom(deriveSeed(seed, `motif:${node.id}`));
  const bounds = node.bounds;
  const cells: MotifCell[] = [];
  const structure = dialect.structural;
  const ornament = dialect.ornament;
  const inhabitant = dialect.inhabitant;
  const h = Math.max(1, bounds.height);
  const w = Math.max(1, bounds.width);
  if (family === 'window' || family === 'broken-window') {
    drawFrame(cells, bounds, structure, 'motif');
    if (w > 2 && h > 2) { put(cells, Math.floor(w / 2), 1, random.bool(0.4) ? '#' : ornament[0], 'motif', bounds, ornament); if (h > 3) put(cells, Math.floor(w / 2), h - 2, node.tags.includes('damaged') ? ' ' : '#', 'surface', bounds, structure); }
  } else if (family === 'arch' || family === 'gate') {
    const glyph = structure.includes('/') ? '/' : '╱';
    for (let x = 0; x < w; x += 1) { put(cells, x, 0, x < w / 2 ? glyph : (structure.includes('\\') ? '\\' : '╲'), 'motif', bounds, structure); if (h > 2) put(cells, x, h - 1, '-', 'motif', bounds, structure); }
    if (w > 2) { put(cells, 0, 1, '|', 'motif', bounds, structure); put(cells, w - 1, 1, '|', 'motif', bounds, structure); }
  } else if (family === 'root' || family === 'branch' || family === 'tendril') {
    for (let y = 0; y < h; y += 1) { const center = Math.floor(w / 2) + Math.round(Math.sin((y + random.next()) * 1.7) * Math.max(0, w / 3)); put(cells, center, y, y % 2 ? '/' : '\\', 'motif', bounds, structure); if (w > 4 && y % 3 === 0) put(cells, Math.max(0, center - 1), y, '~', 'surface', bounds, ornament); }
  } else if (family === 'conduit' || family === 'signal-chain' || family === 'pulse') {
    const line = structure.includes('=') ? '=' : '-';
    for (let x = 0; x < w; x += 1) put(cells, x, Math.floor(h / 2), x % 4 === 0 ? '+' : line, 'motif', bounds, structure);
    if (h > 2) { put(cells, 1, Math.floor(h / 2) - 1, '|', 'motif', bounds, structure); put(cells, w - 2, Math.floor(h / 2) + 1, '|', 'motif', bounds, structure); }
  } else if (family === 'relay' || family === 'terminal' || family === 'sensor') {
    drawFrame(cells, bounds, structure, 'motif');
    put(cells, Math.floor(w / 2), Math.floor(h / 2), ornament[0] ?? '+', 'motif', bounds, ornament);
    if (w > 4) put(cells, 1, Math.floor(h / 2), '-', 'surface', bounds, structure);
  } else if (family === 'shrine' || family === 'altar' || family === 'votive') {
    drawFrame(cells, bounds, structure, 'motif');
    put(cells, Math.floor(w / 2), Math.max(1, Math.floor(h / 2)), ornament[1] ?? 'o', 'motif', bounds, ornament);
    if (h > 3) put(cells, Math.floor(w / 2), h - 2, '_', 'motif', bounds, structure);
  } else if (family === 'dwelling' || family === 'watchpost') {
    if (w > 2) { put(cells, 0, 1, '/', 'motif', bounds, structure); put(cells, w - 1, 1, '\\', 'motif', bounds, structure); for (let x = 1; x < w - 1; x += 1) put(cells, x, 2, '_', 'motif', bounds, structure); }
    if (h > 3) { put(cells, 1, h - 1, '|', 'motif', bounds, structure); put(cells, w - 2, h - 1, '|', 'motif', bounds, structure); }
  } else if (family === 'strata' || family === 'shelf' || family === 'sediment') {
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if ((x + y + node.repetition.phase) % 3 !== 1) put(cells, x, y, y % 2 ? '-' : '_', 'surface', bounds, structure);
  } else if (family === 'crack' || family === 'scar' || family === 'repair') {
    for (let y = 0; y < h; y += 1) put(cells, Math.min(w - 1, Math.floor((y * 3 + node.repetition.phase) % w)), y, y % 2 ? '/' : '\\', 'surface', bounds, structure);
  } else if (family === 'figure' || family === 'pilgrim' || family === 'worker' || family === 'sentinel') {
    const x = Math.floor(w / 2); put(cells, x, 0, inhabitant[0] ?? 'o', 'inhabitant', bounds, inhabitant); if (h > 1) put(cells, x, 1, inhabitant[1] ?? '|', 'inhabitant', bounds, inhabitant); if (h > 2) { put(cells, Math.max(0, x - 1), h - 1, '/', 'inhabitant', bounds, inhabitant); put(cells, Math.min(w - 1, x + 1), h - 1, '\\', 'inhabitant', bounds, inhabitant); }
  } else if (family === 'colony' || family === 'nest' || family === 'leaf-cluster') {
    for (let index = 0; index < Math.max(2, Math.floor((w * h) / 4)); index += 1) put(cells, random.int(0, w - 1), random.int(0, h - 1), random.pick(ornament.length ? ornament : ['o']), 'inhabitant', bounds, ornament);
  } else if (family === 'antenna') {
    const x = Math.floor(w / 2); for (let y = 0; y < h; y += 1) put(cells, x, y, '|', 'motif', bounds, structure); if (w > 2) { put(cells, 0, 0, '-', 'motif', bounds, structure); put(cells, w - 1, 0, '-', 'motif', bounds, structure); }
  } else if (family === 'star' || family === 'marker' || family === 'sigil') {
    put(cells, Math.floor(w / 2), Math.floor(h / 2), ornament[0] ?? '*', 'motif', bounds, ornament);
    if (w > 2) { put(cells, Math.floor(w / 2) - 1, Math.floor(h / 2), '.', 'surface', bounds, ornament); put(cells, Math.floor(w / 2) + 1, Math.floor(h / 2), '.', 'surface', bounds, ornament); }
  } else {
    put(cells, Math.floor(w / 2), Math.floor(h / 2), ornament[0] ?? '+', 'motif', bounds, ornament);
  }
  return cells;
}

export function motifDefinition(family: string): MotifDefinition { return findDefinition(family); }
