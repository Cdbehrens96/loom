import type { ArtDirection, GenerationControls, ProceduralComposition, ProceduralNode, QuiltDocument, SemanticField, Seed, TextCellBounds, TextMacroGlyph, TextNestedQuilt } from '../../domain/types';
import { TextGrid } from '../../domain/textGrid';
import { isSafeGlyph } from '../../domain/glyphWidth';
import { deriveSeed, SeededRandom, stableId } from '../../utils/seededRandom';
import { renderMotif } from '../motifs/library';
import { rhythmValue } from '../composition/programs';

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

function drawStructure(grid: TextGrid, layers: Map<string, CellLayer>, node: ProceduralNode, art: ArtDirection, genome: ProceduralComposition['dna']['genome']): void {
  const bounds = node.bounds;
  if (node.kind !== 'structure' && node.kind !== 'segment') return;
  const dialect = node.localDialect ?? (art.controls.wordlessMode ? { structural: ['|', '-', '#'], density: ['.', ':', '#'], ornament: ['+', '*'], atmosphere: ['.', ':'], inhabitant: ['·', '|'] } : undefined);
  const glyphs = art.controls.wordlessMode ? ['│', '─', '#'] : (dialect?.structural ?? ['|', '-', '=', '#', '/', '\\']);
  const priority = node.scale === 'motif' ? 76 : 82;
  if (node.material === 'root' || node.tags.includes('branch') || node.tags.includes('living mass')) {
    const spine = bounds.x + Math.floor(bounds.width / 2);
    line(grid, layers, { x: spine, y: bounds.y + bounds.height - 1 }, { x: spine, y: bounds.y }, '|', priority, art.controls.emojiMode);
    for (let y = bounds.y + bounds.height - 2; y >= bounds.y; y -= Math.max(1, node.repetition.interval - 1)) {
      const spread = Math.max(1, Math.floor((bounds.y + bounds.height - y) / 3));
      line(grid, layers, { x: spine, y }, { x: Math.max(bounds.x, spine - spread), y: Math.max(bounds.y, y - 1) }, '╱', priority, art.controls.emojiMode);
      if (bounds.width > 5) line(grid, layers, { x: spine, y }, { x: Math.min(bounds.x + bounds.width - 1, spine + spread), y: Math.max(bounds.y, y - 1) }, '╲', priority, art.controls.emojiMode);
    }
    return;
  }
  if (node.material === 'sediment' || node.tags.includes('horizontal strata') || genome.subdivision === 'strata') {
    for (let y = bounds.y; y < bounds.y + bounds.height; y += 1) if (rhythmValue(genome.repetition, y - bounds.y, bounds.height, node.seed)) for (let x = bounds.x; x < bounds.x + bounds.width; x += 1) if ((x + y + node.repetition.phase) % (genome.repetition === 'grouped' ? 5 : 4) !== 0) drawCell(grid, layers, x, y, y % 4 === 0 ? '_' : '-', priority, art.controls.emojiMode);
    return;
  }
  if (node.material === 'signal' || node.material === 'metal' || node.tags.includes('module') || node.tags.includes('core')) {
    if (genome.subdivision === 'conduits' || node.tags.some((tag) => tag.includes('conduit'))) {
      for (let y = bounds.y + 1; y < bounds.y + bounds.height - 1; y += Math.max(2, node.repetition.interval)) for (let x = bounds.x; x < bounds.x + bounds.width; x += 1) if (rhythmValue(genome.repetition, x, bounds.width, node.seed)) drawCell(grid, layers, x, y, x % 5 === 0 ? '+' : (glyphs.includes('=') ? '=' : '-'), priority, art.controls.emojiMode);
    } else {
      frame(grid, layers, bounds, glyphs, priority, art.controls.emojiMode);
      for (let x = bounds.x + 1; x < bounds.x + bounds.width - 1; x += Math.max(2, node.repetition.interval)) for (let y = bounds.y + 1; y < bounds.y + bounds.height - 1; y += Math.max(1, node.repetition.interval - 1)) if (rhythmValue(genome.repetition, y - bounds.y, bounds.height, node.seed)) drawCell(grid, layers, x, y, (x + y) % 3 === 0 ? '+' : '|', priority - 2, art.controls.emojiMode);
    }
    return;
  }
  if (genome.subdivision === 'branching-limbs' || node.tags.includes('branch')) {
    const spine = bounds.x + Math.floor(bounds.width / 2);
    line(grid, layers, { x: spine, y: bounds.y + bounds.height - 1 }, { x: spine, y: bounds.y }, '|', priority, art.controls.emojiMode);
    for (let index = 1; index < Math.max(2, Math.floor(bounds.height / 2)); index += 1) { const y = bounds.y + bounds.height - 1 - index * 2; const spread = Math.min(Math.floor(bounds.width / 2), index + 1); line(grid, layers, { x: spine, y }, { x: Math.max(bounds.x, spine - spread), y: Math.max(bounds.y, y - 1) }, '/', priority - 1, art.controls.emojiMode); if (bounds.width > 5) line(grid, layers, { x: spine, y }, { x: Math.min(bounds.x + bounds.width - 1, spine + spread), y: Math.max(bounds.y, y - 1) }, '\\', priority - 1, art.controls.emojiMode); }
    return;
  }
  if (genome.subdivision === 'nested-boxes' || node.tags.includes('chamber') || node.tags.includes('cavity')) {
    frame(grid, layers, bounds, glyphs, priority, art.controls.emojiMode);
    if (bounds.width > 5 && bounds.height > 4) frame(grid, layers, { x: bounds.x + 2, y: bounds.y + 1, width: bounds.width - 4, height: bounds.height - 2 }, glyphs, priority - 1, art.controls.emojiMode);
    return;
  }
  frame(grid, layers, bounds, glyphs, priority, art.controls.emojiMode);
  const roof = node.tags.includes('dominant mass') || node.role.includes('tower') || node.role.includes('shrine') || genome.silhouette === 'tapering-tower';
  if (roof && bounds.width >= 5) for (let x = 0; x < bounds.width; x += 1) if (rhythmValue(genome.repetition, x, bounds.width, node.seed)) drawCell(grid, layers, bounds.x + x, bounds.y, x < bounds.width / 2 ? '/' : '\\', priority + 1, art.controls.emojiMode);
  for (let y = bounds.y + 2; y < bounds.y + bounds.height - 1; y += Math.max(2, node.repetition.interval)) for (let x = bounds.x + 1; x < bounds.x + bounds.width - 1; x += Math.max(2, node.repetition.interval - 1)) if (rhythmValue(genome.repetition, y - bounds.y, bounds.height, node.seed)) drawCell(grid, layers, x, y, node.material === 'bone' && !art.controls.wordlessMode ? 'o' : (dialect?.density?.[2] ?? '#'), priority - 3, art.controls.emojiMode);
}

function drawVoid(grid: TextGrid, layers: Map<string, CellLayer>, node: ProceduralNode, emojiMode: boolean): void {
  const shape = node.tags.find((tag) => tag.startsWith('void:'))?.slice(5);
  for (let y = node.bounds.y; y < node.bounds.y + node.bounds.height; y += 1) for (let x = node.bounds.x; x < node.bounds.x + node.bounds.width; x += 1) {
    const nx = (x - node.bounds.x) / Math.max(1, node.bounds.width - 1) - 0.5; const ny = (y - node.bounds.y) / Math.max(1, node.bounds.height - 1) - 0.5;
    const distance = shape === 'vertical-chasm' ? Math.abs(nx) : shape === 'horizontal-corridor' ? Math.abs(ny) : Math.abs(nx) + Math.abs(ny) * 0.8;
    if (distance < 0.46 || (x + y) % 5 !== 0) drawCell(grid, layers, x, y, ' ', 60, emojiMode);
  }
}

function macro(grid: TextGrid, layers: Map<string, CellLayer>, node: ProceduralNode, glyph: string, emojiMode: boolean): TextMacroGlyph | undefined {
  if (node.bounds.width < 7 || node.bounds.height < 3) return undefined;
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
  structures.forEach((node) => drawStructure(input.grid, layers, node, input.artDirection, input.composition.dna.genome));
  for (const relationship of input.composition.relationships) {
    const from = nodes.find((node) => node.id === relationship.fromId);
    const to = nodes.find((node) => node.id === relationship.toId);
    if (from && to) {
      const start = from.anchors[relationship.relation === 'support' ? 'bottom' : relationship.relation === 'root' ? 'base' : 'right'] ?? center(from.bounds);
      const end = to.anchors[relationship.relation === 'support' ? 'top' : relationship.relation === 'root' ? 'base' : 'left'] ?? center(to.bounds);
      if (relationship.relation === 'threshold') { line(input.grid, layers, start, { x: end.x, y: start.y }, relationship.glyph, 72, input.artDirection.controls.emojiMode); line(input.grid, layers, { x: end.x, y: start.y }, end, relationship.glyph, 72, input.artDirection.controls.emojiMode); } else if (relationship.relation === 'support') { line(input.grid, layers, start, { x: start.x, y: end.y }, relationship.glyph, 72, input.artDirection.controls.emojiMode); line(input.grid, layers, { x: start.x, y: end.y }, end, relationship.glyph, 72, input.artDirection.controls.emojiMode); } else line(input.grid, layers, start, end, relationship.glyph, 72, input.artDirection.controls.emojiMode);
    }
  }
  nodes.filter((node) => node.kind === 'motif' || node.kind === 'habitat' || node.kind === 'surface').forEach((node) => {
    for (const cell of renderMotif(node, input.seed, node.localDialect ? { ...input.composition.dna.dialect, ...node.localDialect } : input.composition.dna.dialect)) drawCell(input.grid, layers, cell.x, cell.y, cell.glyph, cell.layer === 'inhabitant' ? 56 : cell.layer === 'surface' ? 48 : 62, input.artDirection.controls.emojiMode);
  });
  const macroCandidate = structures.find((node) => node.tags.includes('dominant mass') || node.tags.includes('core') || node.tags.includes('living mass')) ?? structures.find((node) => node.bounds.width >= 7 && node.bounds.height >= 3) ?? input.composition.nodes.find((node) => node.kind === 'mass' && node.bounds.width >= 7 && node.bounds.height >= 3);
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
  input.composition.history.forEach((event) => {
    const node = nodes.find((candidate) => candidate.id === event.nodeId); if (!node) return;
    const random = new SeededRandom(event.seed);
    const cuts = Math.max(1, Math.floor(node.bounds.width * node.bounds.height * event.severity * 0.04));
    for (let index = 0; index < cuts; index += 1) drawCell(input.grid, layers, node.bounds.x + random.int(0, Math.max(0, node.bounds.width - 1)), node.bounds.y + random.int(0, Math.max(0, node.bounds.height - 1)), ' ', 88, input.artDirection.controls.emojiMode);
  });
  return { nestedQuilts, macroGlyphs };
}
