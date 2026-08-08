import type { MutationOperation, QuiltDocument, TextCellBounds, TextRegionMetadata } from '../../domain/types';
import { cloneDocument } from '../../domain/serialization';
import { TextGrid } from '../../domain/textGrid';
import { sanitizeGlyph } from '../../domain/glyphWidth';
import { deriveSeed, SeededRandom, stableId } from '../../utils/seededRandom';
import { generateQuilt } from '../generate';
import { evaluateQuality } from '../../quality/critic';
import { buildPresentationPalette } from '../../rendering/palette';

export type MutationRequest = { operation: MutationOperation; seed: string; selectedNodeId?: string; otherDocument?: QuiltDocument };
const TOPOLOGIES = ['classic-grid', 'mosaic', 'dominant-field', 'nested', 'broken-grid', 'columnar', 'horizontal-score', 'atlas', 'palimpsest'] as const;
const COMPOSITION_MUTATIONS = new Set<MutationOperation>(['reroll-composition-dna', 'reroll-silhouette', 'change-primary-grammar', 'mutate-major-structure', 'mutate-motif-family', 'intensify-habitation', 'age-structure', 'restore-structure', 'add-recursive-subscene', 'remove-recursive-subscene', 'increase-surface-ecology', 'decrease-surface-ecology', 'carve-void', 'reconnect-structures', 'intensify-atmosphere', 'reduce-atmosphere', 'shift-symmetry', 'shift-scale-contrast']);

function regionFor(document: QuiltDocument, id: string | undefined): TextRegionMetadata | undefined { return id ? document.text.regionMetadata.find((region) => region.id === id) : undefined; }
function targets(document: QuiltDocument, selectedId?: string): TextRegionMetadata[] { return selectedId ? document.text.regionMetadata.filter((region) => region.id === selectedId) : document.text.regionMetadata; }
function inner(region: TextRegionMetadata): TextCellBounds { return { x: region.bounds.x + 1, y: region.bounds.y + 1, width: Math.max(1, region.bounds.width - 2), height: Math.max(1, region.bounds.height - 2) }; }

function macro(width: number, height: number, glyph: string, kind: 'x' | 'diamond' | 'eye' | 'arrow'): TextGrid {
  const grid = TextGrid.blank(Math.max(3, width), Math.max(3, height));
  const cx = Math.floor(width / 2); const cy = Math.floor(height / 2);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const diagonal = Math.abs(x / Math.max(1, width - 1) - y / Math.max(1, height - 1)) < 0.18 || Math.abs(x / Math.max(1, width - 1) - (1 - y / Math.max(1, height - 1))) < 0.18;
    const diamond = Math.abs(x - cx) / Math.max(1, cx) + Math.abs(y - cy) / Math.max(1, cy) > 0.72 && Math.abs(x - cx) / Math.max(1, cx) + Math.abs(y - cy) / Math.max(1, cy) < 1.28;
    const eye = (x === 0 || x === width - 1 || y === 0 || y === height - 1) && (x > 1 && x < width - 2 || y > 1 && y < height - 2);
    const arrow = y === cy || (x === cx && y < cy) || (y < cy && Math.abs(x - (cx - (cy - y))) <= 0) || (y < cy && Math.abs(x - (cx + (cy - y))) <= 0);
    if ((kind === 'x' && diagonal) || (kind === 'diamond' && diamond) || (kind === 'eye' && eye) || (kind === 'arrow' && arrow)) grid.writeCell(x, y, glyph);
  }
  return grid;
}

function mutateRegion(document: QuiltDocument, grid: TextGrid, region: TextRegionMetadata, request: MutationRequest, index: number): void {
  if (region.locked) return;
  const random = new SeededRandom(deriveSeed(request.seed, region.id));
  const area = inner(region);
  const glyphs = document.glyphSpecies.flatMap((species) => species.candidateGlyphs).map((glyph) => sanitizeGlyph(glyph, document.artDirection.controls.emojiMode)).filter(Boolean);
  const base = glyphs.length ? random.pick(glyphs) : '·';
  const accent = glyphs.length > 1 ? random.pick(glyphs) : '░';
  if (request.operation === 'increase-silence' || request.operation === 'amplify-negative-space') grid.fillRegion(area, ' ');
  if (request.operation === 'reroll-panel-contents' || request.operation === 'mutate-region' || request.operation === 'mutate-all' || request.operation === 'increase-density' || request.operation === 'invert-density') {
    grid.fillRegion(area, ' ');
    const phrase = (region.title ?? region.semanticRole).replace(/[^a-z0-9 ]/gi, '').toUpperCase().slice(0, Math.max(1, area.width));
    if (area.height > 1) grid.centeredText({ x: area.x, y: area.y, width: area.width, height: 1 }, phrase);
    for (let y = area.y + (area.height > 1 ? 2 : 0); y < area.y + area.height; y += 1) for (let x = area.x; x < area.x + area.width; x += 2) if (request.operation === 'increase-density' || request.operation === 'mutate-all' || random.bool(0.62)) grid.writeCell(x, y, (x + y + index) % 3 === 0 ? accent : base);
  }
  if (request.operation === 'open-border') { region.borderMode = 'partial'; grid.partialBorder(region.bounds, { top: true, left: true, right: false, bottom: false }); }
  if (request.operation === 'close-border') { region.borderMode = 'full'; grid.rectangularBorder(region.bounds); }
  if (request.operation === 'convert-to-macro-glyph' && area.width >= 9 && area.height >= 5) {
    const kind = random.pick(['x', 'diamond', 'eye', 'arrow'] as const);
    grid.transparentSpaceBlit(macro(Math.min(16, area.width), Math.min(9, area.height), base, kind), area.x, area.y);
  }
  if (request.operation === 'widen-panel') region.bounds.width = Math.min(document.text.width - region.bounds.x - 1, region.bounds.width + 2);
  if (request.operation === 'heighten-panel') region.bounds.height = Math.min(document.text.height - region.bounds.y - 2, region.bounds.height + 2);
  if (request.operation === 'increase-symbolic-compression') document.artDirection = { ...document.artDirection, controls: { ...document.artDirection.controls, textDensity: Math.max(0, document.artDirection.controls.textDensity - 0.12) } };
  if (request.operation === 'increase-textual-compression') document.artDirection = { ...document.artDirection, controls: { ...document.artDirection.controls, textDensity: Math.min(1, document.artDirection.controls.textDensity + 0.12) } };
}

function mutateText(document: QuiltDocument, request: MutationRequest): QuiltDocument {
  const next = cloneDocument(document);
  const grid = TextGrid.fromLines(next.text.lines, next.text.width, next.text.height, next.artDirection.controls.emojiMode);
  targets(next, request.selectedNodeId).forEach((region, index) => mutateRegion(next, grid, region, request, index));
  if (request.operation === 'add-semantic-bridge' || request.operation === 'remove-semantic-bridge') {
    if (request.operation === 'remove-semantic-bridge') next.text.relationships = request.selectedNodeId ? next.text.relationships.filter((relationship) => relationship.fromId !== request.selectedNodeId && relationship.toId !== request.selectedNodeId) : [];
    else {
      const source = regionFor(next, request.selectedNodeId) ?? next.text.regionMetadata[0];
      const target = next.text.regionMetadata.find((region) => region.id !== source?.id);
      if (source && target) next.text.relationships.push({ id: stableId(request.seed, 'mutation-bridge', next.text.relationships.length), fromId: source.id, toId: target.id, relation: 'mutation bridge', glyph: '↔', cell: { x: Math.min(next.text.width - 1, source.bounds.x + source.bounds.width), y: Math.min(next.text.height - 1, Math.floor((source.bounds.y + target.bounds.y) / 2)) } });
    }
  }
  if (request.operation === 'mutate-patchnote') next.metadata = { ...next.metadata, patchnote: `${next.semanticField.transformations[0]}; the relation remains unresolved.`.split(/\s+/).slice(0, 15).join(' ') };
  next.text.lines = grid.toLines();
  next.text.regionMetadata = next.text.regionMetadata.map((region) => ({ ...region, localLines: grid.copyRegion(region.bounds).toLines() }));
  return next;
}

function appendMutation(document: QuiltDocument, request: MutationRequest): QuiltDocument {
  const sequence = document.history.length;
  const record = { id: stableId(request.seed, 'mutation', sequence), seed: request.seed, subject: document.metadata.subject, presetId: document.generation.presetId, stageSeeds: { mutation: request.seed, 'text-compile': deriveSeed(request.seed, 'text-compile') }, parentId: document.generation.id, operation: request.operation, sequence };
  document.generation = { ...document.generation, parentId: document.generation.id, operation: request.operation, sequence };
  document.history = [...document.history, record];
  document.text.generationHistory = [...document.text.generationHistory, record];
  document.metadata = { ...document.metadata, createdBy: 'mutation' };
  document.quality = evaluateQuality(document);
  if (document.generationManifest) document.generationManifest = { ...document.generationManifest, provenance: 'mutation', quality: document.quality, structuralSignature: document.proceduralComposition?.signature };
  return document;
}

export function applyMutation(source: QuiltDocument, request: MutationRequest): QuiltDocument {
  if (request.operation === 'promote-nested' && request.selectedNodeId) return promoteNested(source, request.selectedNodeId) ?? cloneDocument(source);
  if (request.operation === 'reroll-topology') {
    const currentIndex = TOPOLOGIES.indexOf(source.topology.family);
    const topologyFamily = TOPOLOGIES[(currentIndex + 1) % TOPOLOGIES.length];
    return appendMutation(generateQuilt({ subject: source.metadata.subject, seed: request.seed, presetId: source.generation.presetId, topologyFamily, controls: source.artDirection.controls, depth: source.artDirection.controls.recursionDepth, nodeBudget: source.artDirection.controls.maxNodeCount, createdBy: 'mutation' }), request);
  }
  if (request.operation === 'deepen-recursion' || request.operation === 'flatten-recursion') {
    const depth = request.operation === 'deepen-recursion' ? Math.min(6, source.artDirection.controls.recursionDepth + 1) : 0;
    return appendMutation(generateQuilt({ subject: source.metadata.subject, seed: request.seed, presetId: source.generation.presetId, topologyFamily: source.topology.family, controls: { ...source.artDirection.controls, recursionDepth: depth }, depth, nodeBudget: source.artDirection.controls.maxNodeCount, createdBy: 'mutation' }), request);
  }
  if (COMPOSITION_MUTATIONS.has(request.operation)) {
    const current = source.artDirection.controls;
    const controls = {
      ...current,
      density: request.operation === 'intensify-habitation' || request.operation === 'increase-surface-ecology' ? Math.min(1, current.density + 0.12) : request.operation === 'decrease-surface-ecology' ? Math.max(0.08, current.density - 0.12) : current.density,
      motifRepetition: request.operation === 'mutate-motif-family' || request.operation === 'increase-surface-ecology' ? Math.min(1, current.motifRepetition + 0.16) : request.operation === 'decrease-surface-ecology' ? Math.max(0.05, current.motifRepetition - 0.16) : current.motifRepetition,
      recursionDepth: request.operation === 'add-recursive-subscene' ? Math.min(6, current.recursionDepth + 1) : request.operation === 'remove-recursive-subscene' ? 0 : current.recursionDepth,
      negativeSpaceRatio: request.operation === 'carve-void' || request.operation === 'intensify-atmosphere' ? Math.min(0.7, current.negativeSpaceRatio + 0.12) : request.operation === 'reduce-atmosphere' ? Math.max(0.05, current.negativeSpaceRatio - 0.12) : current.negativeSpaceRatio,
      connectorFrequency: request.operation === 'reconnect-structures' ? 1 : current.connectorFrequency,
      asymmetry: request.operation === 'shift-symmetry' ? (current.asymmetry > 0.55 ? 0.2 : 0.86) : current.asymmetry,
      scaleContrast: request.operation === 'shift-scale-contrast' ? (current.scaleContrast > 0.65 ? 0.3 : 0.96) : current.scaleContrast,
    };
    const currentTopologyIndex = TOPOLOGIES.indexOf(source.topology.family);
    const topologyFamily = request.operation === 'reroll-silhouette' ? TOPOLOGIES[(currentTopologyIndex + 2) % TOPOLOGIES.length] : source.topology.family;
    return appendMutation(generateQuilt({ subject: source.metadata.subject, seed: request.seed, presetId: source.generation.presetId, topologyFamily, controls, depth: controls.recursionDepth, nodeBudget: controls.maxNodeCount, mutationHint: request.operation, createdBy: 'mutation' }), request);
  }
  const next = mutateText(source, request);
  if (request.operation === 'change-dialect') next.text.glyphDialect = `${next.text.glyphDialect} / altered echo`;
  if (request.operation === 'mutate-palette' || request.operation === 'crossbreed') { if (next.proceduralComposition) next.palette = buildPresentationPalette(deriveSeed(request.seed, 'palette'), next.palette, next.proceduralComposition.dna.genome); }
  return appendMutation(next, request);
}

export function promoteNested(document: QuiltDocument, selectedNodeId: string): QuiltDocument | undefined { return document.text.nestedQuilts.find((nested) => nested.id === selectedNodeId)?.document; }
