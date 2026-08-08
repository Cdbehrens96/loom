import type { ArtDirection, GlyphMaterial, GlyphSpecies, GenerationControls, ProceduralComposition, QuiltDocument, SemanticField, TextCellBounds, TextMacroGlyph, TextNestedQuilt, TextQuiltDocument, TextRegionMetadata, TextRelationship, Seed } from '../domain/types';
import { TextGrid } from '../domain/textGrid';
import { isSafeGlyph } from '../domain/glyphWidth';
import type { TextRegionPlan, TextTopologyDefinition } from '../generation/topologies/text';
import { clamp, deriveSeed, SeededRandom, stableId } from '../utils/seededRandom';
import { renderComposition } from '../generation/passes/renderComposition';

export type TextCompilationInput = {
  seed: Seed;
  semantic: SemanticField;
  artDirection: ArtDirection;
  materials: GlyphMaterial[];
  species: GlyphSpecies[];
  topology: TextTopologyDefinition;
  controls: GenerationControls;
  depth: number;
  nodeBudget: number;
  composition: ProceduralComposition;
  metadata: { title: string; patchnote: string; subject: string };
  nestedFactory: (input: { subject: string; seed: Seed; presetId: string; controls: Partial<GenerationControls>; depth: number; nodeBudget: number; createdBy: 'mutation' | 'local-generator' }) => QuiltDocument;
};

function interior(plan: TextRegionPlan): TextCellBounds { return { x: plan.x + 1, y: plan.y + 1, width: Math.max(1, plan.width - 2), height: Math.max(1, plan.height - 2) }; }
function chooseGlyph(input: TextCompilationInput, random: SeededRandom, preferred?: string): string {
  if (preferred && isSafeGlyph(preferred, input.controls.emojiMode)) return preferred;
  const candidates = input.species.flatMap((species) => species.candidateGlyphs).filter((glyph) => isSafeGlyph(glyph, input.controls.emojiMode));
  return candidates.length ? random.pick(candidates) : '·';
}
function word(value: string): string { return value.replace(/[^a-z0-9 ]/gi, '').toUpperCase().replace(/\s+/g, ' ').slice(0, 17); }
function relationGlyph(value: string): string { return value; }

function drawMacroGlyph(kind: TextMacroGlyph['kind'], width: number, height: number, fillGlyph: string, emojiMode = false): TextGrid {
  const grid = TextGrid.blank(Math.max(3, width), Math.max(3, height), ' ', emojiMode);
  const centerX = Math.floor(width / 2); const centerY = Math.floor(height / 2);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const dx = Math.abs(x - centerX); const dy = Math.abs(y - centerY);
    const diagonal = Math.abs(x / Math.max(1, width - 1) - y / Math.max(1, height - 1)) < 0.18 || Math.abs(x / Math.max(1, width - 1) - (1 - y / Math.max(1, height - 1))) < 0.18;
    const diamond = Math.abs(dx / Math.max(1, centerX) + dy / Math.max(1, centerY) - 1) < 0.28;
    const eye = (y === 0 || y === height - 1 || x === 0 || x === width - 1) && (x > 1 && x < width - 2 || y > 1 && y < height - 2);
    const spiral = (x === 1 && y > 1) || (y === 1 && x > 1 && x < width - 2) || (x === width - 2 && y > 1 && y < height - 3) || (y === height - 3 && x > 2 && x < width - 2) || (x === 3 && y > 3 && y < height - 4);
    const arrow = y === centerY || (y < centerY && Math.abs(x - (centerX - (centerY - y))) <= 0) || (y < centerY && Math.abs(x - (centerX + (centerY - y))) <= 0);
    const visible = kind === 'x' ? diagonal : kind === 'diamond' ? diamond : kind === 'eye' ? eye : kind === 'spiral' ? spiral : kind === 'arrow' ? arrow : diagonal || diamond;
    if (visible) grid.writeCell(x, y, fillGlyph);
  }
  return grid;
}

function drawPanelContents(input: TextCompilationInput, grid: TextGrid, plan: TextRegionPlan, index: number): void {
  if (plan.role === 'void') return;
  const random = new SeededRandom(deriveSeed(plan.seed, 'panel-content'));
  const area = interior(plan);
  const selected = input.species[index % Math.max(1, input.species.length)];
  const material = input.materials.find((candidate) => candidate.id === selected?.materialId);
  if (!input.controls.wordlessMode && plan.title && area.height > 1) grid.centeredText({ x: area.x, y: area.y, width: area.width, height: 1 }, plan.title, input.controls.emojiMode);
  const startY = area.y + (!input.controls.wordlessMode && plan.title ? 2 : 0);
  const usableHeight = Math.max(0, area.y + area.height - startY);
  const baseGlyph = chooseGlyph(input, random, selected?.candidateGlyphs[0]);
  const accentGlyph = chooseGlyph(input, random, selected?.candidateGlyphs[1]);
  const conceptIndex = input.controls.motifRepetition > 0.7 ? index % 2 : index;
  const concepts = [plan.semanticFocus, input.semantic.motifs[conceptIndex % input.semantic.motifs.length], input.semantic.transformations[conceptIndex % input.semantic.transformations.length]].map(word).filter(Boolean);
  const proseThreshold = 0.2 + input.controls.textCompression * 0.12;
  if (!input.controls.wordlessMode && input.controls.textDensity > proseThreshold && concepts.length && usableHeight > 0) grid.alignedText({ x: area.x, y: startY, width: area.width, height: 1 }, concepts[0], plan.role === 'marginal' ? 'left' : 'center');
  const patternRows = Math.max(0, usableHeight - (!input.controls.wordlessMode && input.controls.textDensity > proseThreshold ? 2 : 0));
  for (let row = 0; row < patternRows; row += 1) {
    const y = startY + (!input.controls.wordlessMode && input.controls.textDensity > proseThreshold ? 2 : 0) + row;
    const asymmetry = 1 + input.controls.asymmetry * ((index % 3) - 1) * 0.16;
    const density = clamp(input.controls.density * (1 - input.controls.negativeSpaceRatio * 0.45) * asymmetry * (0.45 + (row % 4) * 0.12), 0, 1);
    if (input.controls.disruptionIntensity > 0.2 && random.bool(input.controls.disruptionIntensity * 0.08)) continue;
    if (material?.family === 'flow') {
      const offset = (row * 2 + index) % 4;
      for (let x = area.x + offset; x < area.x + area.width; x += 3) if (random.bool(density)) grid.writeCell(x, y, row % 2 ? accentGlyph : baseGlyph);
    } else if (material?.family === 'structure') {
      for (let x = area.x; x < area.x + area.width; x += 2) if ((x + row + index) % 3 !== 0) grid.writeCell(x, y, row % 3 === 0 ? '─' : baseGlyph);
    } else if (material?.family === 'emergence' || material?.family === 'focus') {
      const x = area.x + Math.floor(area.width * (0.2 + ((row * 17 + index * 11) % 60) / 100));
      if (x < area.x + area.width) grid.writeCell(x, y, row % 3 === 0 ? '✦' : accentGlyph);
    } else if (material?.family === 'organic') {
      for (let x = area.x; x < area.x + area.width; x += 4) if (random.bool(density)) grid.writeCell(x, y, row % 2 ? '╱' : '~');
    } else {
      for (let x = area.x; x < area.x + area.width; x += 2) if (random.bool(density * 0.75)) grid.writeCell(x, y, (x + row) % 3 === 0 ? accentGlyph : baseGlyph);
    }
  }
  if (!input.controls.wordlessMode && input.controls.textDensity > 0.48 + input.controls.textCompression * 0.1 && usableHeight > 2 && concepts[1]) grid.alignedText({ x: area.x, y: area.y + area.height - 1, width: area.width, height: 1 }, concepts[1], 'right');
}

function drawBorder(grid: TextGrid, plan: TextRegionPlan): void {
  if (plan.borderMode === 'full') grid.rectangularBorder(plan, plan.span.columns > 2 ? 'double' : 'single');
  else if (plan.borderMode === 'partial') grid.partialBorder(plan, { top: true, left: true, right: true, bottom: false });
  else if (plan.borderMode === 'broken') grid.partialBorder(plan, { top: true, left: false, right: true, bottom: true });
  else if (plan.borderMode === 'implied') grid.horizontalLine(plan.x + 1, plan.y, Math.max(0, plan.width - 2), '·');
}

function regionMetadata(grid: TextGrid, plan: TextRegionPlan): TextRegionMetadata {
  return { id: plan.id, bounds: { x: plan.x, y: plan.y, width: plan.width, height: plan.height }, semanticRole: plan.semanticFocus, title: plan.title, borderMode: plan.borderMode, localLines: grid.copyRegion(plan).toLines() };
}

function placeRelationships(grid: TextGrid, topology: TextTopologyDefinition, relationships: TextRelationship[]): void {
  for (const relationship of relationships) {
    const from = topology.regions.find((region) => region.id === relationship.fromId);
    const to = topology.regions.find((region) => region.id === relationship.toId);
    if (!from || !to) continue;
    const x = from.x + from.width <= to.x ? from.x + from.width : to.x + to.width <= from.x ? to.x + to.width : Math.floor((from.x + to.x) / 2);
    const y = from.y + from.height <= to.y ? from.y + from.height : to.y + to.height <= from.y ? to.y + to.height : Math.floor((from.y + to.y) / 2);
    const safeX = Math.max(0, Math.min(grid.width - 1, x)); const safeY = Math.max(0, Math.min(grid.height - 1, y));
    grid.writeCell(safeX, safeY, relationGlyph(relationship.glyph));
    relationship.cell = { x: safeX, y: safeY };
  }
}

function compileNested(input: TextCompilationInput, grid: TextGrid, plan: TextRegionPlan, index: number, nestedQuilts: TextNestedQuilt[]): void {
  if (input.depth <= 0 || input.controls.recursionDepth <= 0 || plan.width < 22 || plan.height < 9) return;
  const nestedBounds = { x: plan.x + 2, y: plan.y + Math.max(2, Math.floor(plan.height * 0.28)), width: Math.max(16, plan.width - 4), height: Math.max(7, Math.floor(plan.height * 0.52)) };
  const nested = input.nestedFactory({ subject: `${input.semantic.transformations[index % input.semantic.transformations.length]} / ${input.semantic.motifs[index % input.semantic.motifs.length]}`, seed: deriveSeed(input.seed, `nested-text:${index}`), presetId: 'recursive', controls: { ...input.controls, canvasWidth: nestedBounds.width, canvasHeight: nestedBounds.height, recursionDepth: Math.max(0, input.controls.recursionDepth - 1), maxNodeCount: Math.max(80, Math.floor(input.nodeBudget * 0.42)) }, depth: input.depth - 1, nodeBudget: Math.max(80, Math.floor(input.nodeBudget * 0.42)), createdBy: 'local-generator' });
  const nestedGrid = TextGrid.fromLines(nested.text.lines, nestedBounds.width, nestedBounds.height, input.controls.emojiMode);
  grid.transparentSpaceBlit(nestedGrid, nestedBounds.x, nestedBounds.y, input.controls.emojiMode);
  nestedQuilts.push({ id: stableId(input.seed, 'text-nested', index), bounds: nestedBounds, semanticRole: 'semantic zoom', document: nested });
}

export function compileTextQuilt(input: TextCompilationInput): TextQuiltDocument {
  const width = input.topology.width; const height = input.topology.height;
  const grid = TextGrid.blank(width, height, ' ', input.controls.emojiMode);
  const legacyMode = input.composition.dna.genome.legacyPanelExpression;
  if (!input.controls.wordlessMode && (legacyMode === 'structural' || legacyMode === 'exposed')) grid.alignedText({ x: 0, y: 0, width, height: 1 }, `#${word(input.metadata.title)}  ·  ${word(input.artDirection.dialect)}`, 'left', input.controls.emojiMode);
  const macroGlyphs: TextMacroGlyph[] = [];
  const nestedQuilts: TextNestedQuilt[] = [];
  for (let index = 0; index < input.topology.regions.length; index += 1) {
    const plan = input.topology.regions[index];
    if (legacyMode === 'structural' || legacyMode === 'exposed') drawPanelContents(input, grid, plan, index);
    if (legacyMode === 'exposed' && plan.role !== 'void' && input.controls.macroGlyphFrequency > 0 && plan.width >= 16 && plan.height >= 8 && new SeededRandom(deriveSeed(plan.seed, 'macro')).bool(input.controls.macroGlyphFrequency * (plan.role === 'dominant' || plan.role === 'monument' ? 1.35 : 0.45))) {
      const macroBounds = { x: plan.x + Math.max(2, Math.floor(plan.width * 0.1)), y: plan.y + Math.max(2, Math.floor(plan.height * 0.22)), width: Math.max(7, Math.floor(plan.width * (0.26 + input.controls.scaleContrast * 0.14))), height: Math.max(5, Math.floor(plan.height * (0.38 + input.controls.scaleContrast * 0.12))) };
      const random = new SeededRandom(deriveSeed(plan.seed, 'macro-kind'));
      const fillGlyph = chooseGlyph(input, random, input.species[index % Math.max(1, input.species.length)]?.candidateGlyphs[0]);
      const kind = random.pick(['x', 'diamond', 'eye', 'spiral', 'arrow', 'sigil'] as const);
      grid.transparentSpaceBlit(drawMacroGlyph(kind, macroBounds.width, macroBounds.height, fillGlyph, input.controls.emojiMode), macroBounds.x, macroBounds.y, input.controls.emojiMode);
      macroGlyphs.push({ id: stableId(plan.seed, 'macro', index), kind, bounds: macroBounds, fillGlyph, center: { x: macroBounds.x + Math.floor(macroBounds.width / 2), y: macroBounds.y + Math.floor(macroBounds.height / 2) } });
    }
    if (legacyMode === 'exposed' || (legacyMode === 'subordinate' && plan.borderMode !== 'full' && new SeededRandom(deriveSeed(plan.seed, 'subordinate-border')).bool(0.35))) drawBorder(grid, plan);
  }
  const procedural = renderComposition({ grid, composition: input.composition, semantic: input.semantic, artDirection: input.artDirection, seed: input.seed, depth: input.depth, nodeBudget: input.nodeBudget, nestedFactory: input.nestedFactory });
  nestedQuilts.push(...procedural.nestedQuilts);
  macroGlyphs.push(...procedural.macroGlyphs);
  const proceduralRelationships: TextRelationship[] = input.composition.relationships.map((relationship) => {
    const from = input.composition.nodes.find((node) => node.id === relationship.fromId);
    const to = input.composition.nodes.find((node) => node.id === relationship.toId);
    const start = from?.anchors[relationship.relation === 'support' ? 'bottom' : relationship.relation === 'root' ? 'base' : 'right'];
    const end = to?.anchors[relationship.relation === 'support' ? 'top' : relationship.relation === 'root' ? 'base' : 'left'];
    return { id: `procedural-${relationship.id}`, fromId: relationship.fromId, toId: relationship.toId, relation: relationship.relation, glyph: relationship.glyph, cell: from && to ? { x: Math.max(0, Math.min(width - 1, Math.floor(((start?.x ?? from.bounds.x) + (end?.x ?? to.bounds.x)) / 2))), y: Math.max(0, Math.min(height - 1, Math.floor(((start?.y ?? from.bounds.y) + (end?.y ?? to.bounds.y)) / 2))) } : undefined };
  });
  const visibleRelationships = legacyMode === 'structural' || legacyMode === 'exposed' ? input.topology.relationships.filter((_, index) => new SeededRandom(deriveSeed(input.seed, `relationship-visibility:${index}`)).bool(input.controls.connectorFrequency)) : [];
  placeRelationships(grid, input.topology, visibleRelationships);
  if (!input.controls.wordlessMode && (legacyMode === 'structural' || legacyMode === 'exposed')) {
    const patchnote = `#${word(input.metadata.title)}: ${word(input.metadata.patchnote)}`;
    grid.alignedText({ x: 0, y: height - 2, width, height: 1 }, patchnote, 'left', input.controls.emojiMode);
    grid.alignedText({ x: 0, y: height - 1, width, height: 1 }, `${input.artDirection.symbient.kaomoji}  ${input.artDirection.readingPath}  ·  ${input.seed}`, 'right', input.controls.emojiMode);
  }
  return { schemaVersion: '2.0', id: stableId(input.seed, 'text-document', 0), generationSeed: input.seed, width, height, lines: grid.toLines(), semanticField: input.semantic, regionMetadata: input.topology.regions.map((plan) => regionMetadata(grid, plan)), relationships: [...input.topology.relationships, ...proceduralRelationships], glyphDialect: input.artDirection.dialect, nestedQuilts, macroGlyphs, generationHistory: [] };
}

export function textDocumentToPlainText(document: TextQuiltDocument): string { return document.lines.join('\n'); }
