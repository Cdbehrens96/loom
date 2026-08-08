import type { ArtDirection, GenerationControls, ProceduralComposition, ProceduralNode, QuiltDocument, SemanticField, Seed, TextCellBounds, TextMacroGlyph, TextNestedQuilt } from '../../domain/types';
import { TextGrid } from '../../domain/textGrid';
import { isSafeGlyph } from '../../domain/glyphWidth';
import { deriveSeed, SeededRandom, stableId } from '../../utils/seededRandom';
import { renderMotif } from '../motifs/library';

export type NestedFactory = (input: { subject: string; seed: Seed; presetId: string; controls: Partial<GenerationControls>; depth: number; nodeBudget: number; createdBy: 'mutation' | 'local-generator' }) => QuiltDocument;
export type CompositionRenderInput = { grid: TextGrid; composition: ProceduralComposition; semantic: SemanticField; artDirection: ArtDirection; seed: Seed; depth: number; nodeBudget: number; nestedFactory: NestedFactory };
export type CompositionRenderResult = { nestedQuilts: TextNestedQuilt[]; macroGlyphs: TextMacroGlyph[] };

type CellLayer = { priority: number; glyph: string };

function key(x: number, y: number): string { return `${x}:${y}`; }
function center(bounds: TextCellBounds): { x: number; y: number } { return { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y + Math.floor(bounds.height / 2) }; }

function drawCell(grid: TextGrid, layers: Map<string, CellLayer>, x: number, y: number, glyph: string, priority: number, emojiMode: boolean): void {
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) return;
  const safe = glyph === ' ' ? ' ' : isSafeGlyph(glyph, emojiMode) ? glyph : '?';
  const existing = layers.get(key(x, y)) ?? (grid.readCell(x, y) !== ' ' ? { priority: 12, glyph: grid.readCell(x, y) ?? ' ' } : undefined);
  if (existing && existing.priority > priority) return;
  layers.set(key(x, y), { priority, glyph: safe });
  grid.writeCell(x, y, safe, emojiMode);
}

function line(grid: TextGrid, layers: Map<string, CellLayer>, from: { x: number; y: number }, to: { x: number; y: number }, glyph: string, priority: number, emojiMode: boolean): void {
  let x = from.x; let y = from.y;
  const dx = Math.abs(to.x - from.x); const sx = from.x < to.x ? 1 : -1;
  const dy = -Math.abs(to.y - from.y); const sy = from.y < to.y ? 1 : -1;
  let error = dx + dy;
  while (true) {
    drawCell(grid, layers, x, y, Math.abs(to.x - from.x) >= Math.abs(to.y - from.y) ? (glyph === '│' ? '─' : glyph) : (glyph === '─' ? '│' : glyph), priority, emojiMode);
    if (x === to.x && y === to.y) break;
    const twice = 2 * error;
    if (twice >= dy) { error += dy; x += sx; }
    if (twice <= dx) { error += dx; y += sy; }
  }
}

function frame(grid: TextGrid, layers: Map<string, CellLayer>, bounds: TextCellBounds, glyphs: string[], priority: number, emojiMode: boolean): void {
  if (bounds.width < 2 || bounds.height < 2) return;
  const horizontal = glyphs.includes('-') ? '-' : glyphs.includes('─') ? '─' : '_';
  const vertical = glyphs.includes('|') ? '|' : glyphs.includes('│') ? '│' : '#';
  for (let x = bounds.x; x < bounds.x + bounds.width; x += 1) { drawCell(grid, layers, x, bounds.y, horizontal, priority, emojiMode); drawCell(grid, layers, x, bounds.y + bounds.height - 1, horizontal, priority, emojiMode); }
  for (let y = bounds.y + 1; y < bounds.y + bounds.height - 1; y += 1) { drawCell(grid, layers, bounds.x, y, vertical, priority, emojiMode); drawCell(grid, layers, bounds.x + bounds.width - 1, y, vertical, priority, emojiMode); }
}

function drawStructure(grid: TextGrid, layers: Map<string, CellLayer>, node: ProceduralNode, art: ArtDirection): void {
  const bounds = node.bounds;
  if (node.kind !== 'structure' && node.kind !== 'segment') return;
  const glyphs = art.controls.wordlessMode ? art.controls.emojiMode ? ['|', '-', '#'] : ['|', '-', '#'] : ['|', '-', '=', '#', '/', '\\'];
  const priority = node.scale === 'motif' ? 76 : 82;
  if (node.material === 'root' || node.tags.includes('branch') || node.tags.includes('living mass')) {
    const spine = bounds.x + Math.floor(bounds.width / 2);
    line(grid, layers, { x: spine, y: bounds.y + bounds.height - 1 }, { x: spine, y: bounds.y }, '|', priority, art.controls.emojiMode);
    for (let y = bounds.y + bounds.height - 2; y >= bounds.y; y -= 2) {
      const spread = Math.max(1, Math.floor((bounds.y + bounds.height - y) / 3));
      line(grid, layers, { x: spine, y }, { x: Math.max(bounds.x, spine - spread), y: Math.max(bounds.y, y - 1) }, '╱', priority, art.controls.emojiMode);
      if (bounds.width > 5) line(grid, layers, { x: spine, y }, { x: Math.min(bounds.x + bounds.width - 1, spine + spread), y: Math.max(bounds.y, y - 1) }, '╲', priority, art.controls.emojiMode);
    }
    return;
  }
  if (node.material === 'sediment' || node.tags.includes('horizontal strata')) {
    for (let y = bounds.y; y < bounds.y + bounds.height; y += 2) for (let x = bounds.x; x < bounds.x + bounds.width; x += 1) if ((x + y + node.repetition.phase) % 4 !== 0) drawCell(grid, layers, x, y, y % 4 === 0 ? '_' : '-', priority, art.controls.emojiMode);
    return;
  }
  if (node.material === 'signal' || node.material === 'metal' || node.tags.includes('module') || node.tags.includes('core')) {
    frame(grid, layers, bounds, glyphs, priority, art.controls.emojiMode);
    for (let x = bounds.x + 2; x < bounds.x + bounds.width - 1; x += Math.max(3, node.repetition.interval)) for (let y = bounds.y + 1; y < bounds.y + bounds.height - 1; y += 2) drawCell(grid, layers, x, y, (x + y) % 3 === 0 ? '+' : '|', priority - 2, art.controls.emojiMode);
    return;
  }
  frame(grid, layers, bounds, glyphs, priority, art.controls.emojiMode);
  const roof = node.tags.includes('dominant mass') || node.role.includes('tower') || node.role.includes('shrine');
  if (roof && bounds.width >= 5) {
    for (let x = 0; x < bounds.width; x += 2) { drawCell(grid, layers, bounds.x + x, bounds.y, x < bounds.width / 2 ? '/' : '\\', priority + 1, art.controls.emojiMode); }
  }
  for (let y = bounds.y + 3; y < bounds.y + bounds.height - 1; y += Math.max(3, node.repetition.interval)) for (let x = bounds.x + 1; x < bounds.x + bounds.width - 1; x += 4) drawCell(grid, layers, x, y, node.material === 'bone' && !art.controls.wordlessMode ? 'o' : '#', priority - 3, art.controls.emojiMode);
}

function drawVoid(grid: TextGrid, layers: Map<string, CellLayer>, node: ProceduralNode, emojiMode: boolean): void {
  for (let y = node.bounds.y; y < node.bounds.y + node.bounds.height; y += 1) for (let x = node.bounds.x; x < node.bounds.x + node.bounds.width; x += 1) if ((x + y) % 5 !== 0) drawCell(grid, layers, x, y, ' ', 60, emojiMode);
}

function macro(grid: TextGrid, layers: Map<string, CellLayer>, node: ProceduralNode, glyph: string, emojiMode: boolean): TextMacroGlyph | undefined {
  if (node.bounds.width < 9 || node.bounds.height < 5) return undefined;
  const bounds = { x: node.bounds.x + 1, y: node.bounds.y + 1, width: Math.max(5, node.bounds.width - 2), height: Math.max(3, node.bounds.height - 2) };
  const cx = bounds.x + Math.floor(bounds.width / 2); const cy = bounds.y + Math.floor(bounds.height / 2);
  for (let y = bounds.y; y < bounds.y + bounds.height; y += 1) for (let x = bounds.x; x < bounds.x + bounds.width; x += 1) if (Math.abs(x - cx) === Math.abs(y - cy) || y === cy) drawCell(grid, layers, x, y, glyph, 74, emojiMode);
  return { id: stableId(node.seed, 'procedural-macro', 0), kind: 'sigil', bounds, fillGlyph: glyph, center: { x: cx, y: cy } };
}

function atmosphere(grid: TextGrid, layers: Map<string, CellLayer>, node: ProceduralNode, profile: ArtDirection['controls'], glyphs: string[], seed: Seed): void {
  const random = new SeededRandom(deriveSeed(seed, `atmosphere:${node.id}`));
  const count = Math.max(1, Math.floor(node.bounds.width * node.bounds.height * node.density * 0.08));
  for (let index = 0; index < count; index += 1) drawCell(grid, layers, node.bounds.x + random.int(0, Math.max(0, node.bounds.width - 1)), node.bounds.y + random.int(0, Math.max(0, node.bounds.height - 1)), random.pick(glyphs), 18, profile.emojiMode);
}

export function renderComposition(input: CompositionRenderInput): CompositionRenderResult {
  const layers = new Map<string, CellLayer>();
  const nestedQuilts: TextNestedQuilt[] = [];
  const macroGlyphs: TextMacroGlyph[] = [];
  const nodes = input.composition.nodes;
  const structures = nodes.filter((node) => node.kind === 'structure' || node.kind === 'segment');
  const voids = nodes.filter((node) => node.kind === 'void');
  voids.forEach((node) => drawVoid(input.grid, layers, node, input.artDirection.controls.emojiMode));
  structures.forEach((node) => drawStructure(input.grid, layers, node, input.artDirection));
  for (const relationship of input.composition.relationships) {
    const from = nodes.find((node) => node.id === relationship.fromId);
    const to = nodes.find((node) => node.id === relationship.toId);
    if (from && to) line(input.grid, layers, center(from.bounds), center(to.bounds), relationship.glyph, 72, input.artDirection.controls.emojiMode);
  }
  nodes.filter((node) => node.kind === 'motif' || node.kind === 'habitat' || node.kind === 'surface').forEach((node) => {
    for (const cell of renderMotif(node, input.seed, input.composition.dna.dialect)) drawCell(input.grid, layers, cell.x, cell.y, cell.glyph, cell.layer === 'inhabitant' ? 56 : cell.layer === 'surface' ? 48 : 62, input.artDirection.controls.emojiMode);
  });
  const macroCandidate = structures.find((node) => node.tags.includes('dominant mass') || node.tags.includes('core') || node.tags.includes('living mass'));
  if (macroCandidate && input.artDirection.controls.macroGlyphFrequency > 0 && new SeededRandom(deriveSeed(input.seed, 'procedural-macro-visibility')).bool(input.artDirection.controls.macroGlyphFrequency)) {
    const macroGlyph = macro(input.grid, layers, macroCandidate, input.composition.dna.dialect.structural[0] ?? '#', input.artDirection.controls.emojiMode);
    if (macroGlyph) macroGlyphs.push(macroGlyph);
  }
  nodes.filter((node) => node.kind === 'subscene').forEach((node, index) => {
    if (input.depth <= 0 || !input.composition.dna.recursiveProfile.eligible || node.bounds.width < 16 || node.bounds.height < 7) return;
    const nested = input.nestedFactory({ subject: `${input.semantic.transformations[index % input.semantic.transformations.length]} / ${input.semantic.motifs[index % input.semantic.motifs.length]}`, seed: deriveSeed(input.seed, `procedural-subscene:${node.id}`), presetId: 'recursive', controls: { ...input.artDirection.controls, canvasWidth: node.bounds.width, canvasHeight: node.bounds.height, recursionDepth: Math.max(0, input.artDirection.controls.recursionDepth - 1), maxNodeCount: Math.max(80, Math.floor(input.nodeBudget * 0.34)) }, depth: input.depth - 1, nodeBudget: Math.max(80, Math.floor(input.nodeBudget * 0.34)), createdBy: 'local-generator' });
    const nestedGrid = TextGrid.fromLines(nested.text.lines, node.bounds.width, node.bounds.height, input.artDirection.controls.emojiMode);
    for (let y = 0; y < nestedGrid.height; y += 1) for (let x = 0; x < nestedGrid.width; x += 1) { const glyph = nestedGrid.readCell(x, y) ?? ' '; if (glyph !== ' ') drawCell(input.grid, layers, node.bounds.x + x, node.bounds.y + y, glyph, 64, input.artDirection.controls.emojiMode); }
    nestedQuilts.push({ id: stableId(input.seed, 'procedural-subscene', index), bounds: node.bounds, semanticRole: node.role, document: nested });
  });
  nodes.filter((node) => node.kind === 'atmosphere').forEach((node) => atmosphere(input.grid, layers, node, input.artDirection.controls, input.composition.dna.dialect.atmosphere, input.seed));
  return { nestedQuilts, macroGlyphs };
}
