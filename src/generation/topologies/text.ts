import type { GenerationControls, SemanticField, Seed, TextCellBounds, TopologyFamily, TextRelationship } from '../../domain/types';
import { clamp, deriveSeed, SeededRandom, stableId } from '../../utils/seededRandom';

export type TextRegionPlan = TextCellBounds & {
  id: string;
  seed: Seed;
  role: 'dominant' | 'supporting' | 'marginal' | 'void' | 'monument';
  semanticFocus: string;
  title?: string;
  borderMode: 'full' | 'partial' | 'broken' | 'implied' | 'none';
  span: { columns: number; rows: number };
  areaWeight: number;
};

export type TextTopologyDefinition = {
  family: TopologyFamily;
  name: string;
  description: string;
  width: number;
  height: number;
  regions: TextRegionPlan[];
  regionPlans: TextRegionPlan[];
  relationships: TextRelationship[];
  supportsOverlap: boolean;
};

export type TextTopologyInput = { seed: Seed; family: TopologyFamily; controls: GenerationControls; semantic: SemanticField };

const RELATION_GLYPHS = ['→', '↔', '↺', '↯', '≈', '≠', '⇌', '∆'];

function focus(semantic: SemanticField, index: number): string {
  const values = [...semantic.forces, ...semantic.tensions, ...semantic.transformations, ...semantic.motifs];
  return values[index % Math.max(1, values.length)] ?? 'attention';
}

function title(value: string): string { return value.replace(/[^a-z0-9 ]/gi, '').toUpperCase().split(/\s+/).slice(0, 2).join(' ').slice(0, 12); }

function makeRegion(input: TextTopologyInput, random: SeededRandom, index: number, bounds: TextCellBounds, role: TextRegionPlan['role'], columns: number, rows: number): TextRegionPlan {
  const borderMode = role === 'void' ? 'none' : random.bool(input.controls.borderFrequency) ? random.pick(['full', 'partial', 'broken', 'implied'] as const) : 'none';
  const allowTitle = random.bool(input.controls.titleFrequency) && role !== 'void';
  return { id: stableId(input.seed, 'text-region', index), seed: deriveSeed(input.seed, `text-region:${index}`), ...bounds, role, semanticFocus: focus(input.semantic, index), title: allowTitle ? title(focus(input.semantic, index)) : undefined, borderMode, span: { columns, rows }, areaWeight: bounds.width * bounds.height };
}

function relation(input: TextTopologyInput, index: number, fromId: string, toId: string, random: SeededRandom): TextRelationship {
  return { id: stableId(input.seed, 'text-relation', index), fromId, toId, relation: random.pick(['flow', 'tension', 'exchange', 'echo', 'threshold', 'fracture']), glyph: random.pick(RELATION_GLYPHS) };
}

function connect(input: TextTopologyInput, regions: TextRegionPlan[], random: SeededRandom, extras: number): TextRelationship[] {
  const relationships: TextRelationship[] = [];
  for (let index = 1; index < regions.length; index += 1) relationships.push(relation(input, relationships.length, regions[index - 1].id, regions[index].id, random));
  for (let index = 0; index < extras; index += 1) {
    const from = regions[random.int(0, regions.length - 1)];
    const to = regions[random.int(0, regions.length - 1)];
    if (from && to && from.id !== to.id) relationships.push(relation(input, relationships.length, from.id, to.id, random));
  }
  return relationships;
}

function varyRegionSizes(input: TextTopologyInput, regions: TextRegionPlan[]): TextRegionPlan[] {
  const random = new SeededRandom(deriveSeed(input.seed, 'region-size-variance'));
  const variance = clamp(input.controls.regionSizeVariance, 0, 1);
  return regions.map((region) => {
    if (!variance || region.role === 'void') return region;
    const widthDelta = Math.round(region.width * random.range(-0.08, 0.14) * variance);
    const heightDelta = Math.round(region.height * random.range(-0.08, 0.14) * variance);
    const width = clamp(region.width + widthDelta, 5, input.controls.canvasWidth - region.x);
    const height = clamp(region.height + heightDelta, 4, input.controls.canvasHeight - region.y);
    return { ...region, width, height, areaWeight: width * height };
  });
}

function definition(input: TextTopologyInput, name: string, description: string, regions: TextRegionPlan[], relationships: TextRelationship[], supportsOverlap = false): TextTopologyDefinition {
  const varied = varyRegionSizes(input, regions);
  return { family: input.family, name, description, width: input.controls.canvasWidth, height: input.controls.canvasHeight, regions: varied, regionPlans: varied, relationships, supportsOverlap };
}

function classicGrid(input: TextTopologyInput): TextTopologyDefinition {
  const random = new SeededRandom(deriveSeed(input.seed, 'text-topology:classic-grid'));
  const columns = random.pick([2, 3, 4] as const);
  const rows = random.pick([2, 3, 4] as const);
  const usableWidth = input.controls.canvasWidth - 2;
  const usableHeight = input.controls.canvasHeight - 5;
  const cellWidth = Math.max(6, Math.floor((usableWidth - (columns - 1)) / columns));
  const cellHeight = Math.max(4, Math.floor((usableHeight - (rows - 1)) / rows));
  const regions: TextRegionPlan[] = [];
  for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) {
    const index = row * columns + column;
    regions.push(makeRegion(input, random, index, { x: 1 + column * (cellWidth + 1), y: 2 + row * (cellHeight + 1), width: cellWidth, height: cellHeight }, index === Math.floor(regions.length / 2) ? 'dominant' : 'supporting', 1, 1));
  }
  return definition(input, 'Classic Grid', 'A disciplined field of unequal meaning inside aligned cells.', regions, connect(input, regions, random, 1));
}

function mosaic(input: TextTopologyInput): TextTopologyDefinition {
  const random = new SeededRandom(deriveSeed(input.seed, 'text-topology:mosaic'));
  const w = input.controls.canvasWidth; const h = input.controls.canvasHeight;
  const regions = [
    makeRegion(input, random, 0, { x: 1, y: 2, width: Math.floor(w * 0.52), height: Math.floor(h * 0.58) }, 'dominant', 2, 2),
    makeRegion(input, random, 1, { x: Math.floor(w * 0.55), y: 2, width: w - Math.floor(w * 0.55) - 1, height: Math.floor(h * 0.28) }, 'supporting', 1, 1),
    makeRegion(input, random, 2, { x: Math.floor(w * 0.55), y: Math.floor(h * 0.32), width: w - Math.floor(w * 0.55) - 1, height: Math.floor(h * 0.28) }, 'supporting', 1, 1),
    makeRegion(input, random, 3, { x: 1, y: Math.floor(h * 0.63), width: Math.floor(w * 0.3), height: h - Math.floor(h * 0.63) - 2 }, 'marginal', 1, 1),
    makeRegion(input, random, 4, { x: Math.floor(w * 0.32), y: Math.floor(h * 0.63), width: Math.floor(w * 0.31), height: h - Math.floor(h * 0.63) - 2 }, 'supporting', 1, 1),
    makeRegion(input, random, 5, { x: Math.floor(w * 0.65), y: Math.floor(h * 0.63), width: w - Math.floor(w * 0.65) - 1, height: h - Math.floor(h * 0.63) - 2 }, 'marginal', 1, 1),
  ];
  return definition(input, 'Mosaic', 'Rectangular fields vary by span while rows remain aligned.', regions, connect(input, regions, random, 2));
}

function dominantField(input: TextTopologyInput): TextTopologyDefinition {
  const random = new SeededRandom(deriveSeed(input.seed, 'text-topology:dominant-field'));
  const w = input.controls.canvasWidth; const h = input.controls.canvasHeight;
  const rightX = Math.floor(w * 0.7);
  const regions = [
    makeRegion(input, random, 0, { x: 1, y: 2, width: rightX - 2, height: h - 5 }, 'monument', 3, 3),
    makeRegion(input, random, 1, { x: rightX + 1, y: 2, width: w - rightX - 2, height: Math.floor(h * 0.25) }, 'marginal', 1, 1),
    makeRegion(input, random, 2, { x: rightX + 1, y: Math.floor(h * 0.3), width: w - rightX - 2, height: Math.floor(h * 0.25) }, 'supporting', 1, 1),
    makeRegion(input, random, 3, { x: rightX + 1, y: Math.floor(h * 0.6), width: w - rightX - 2, height: Math.floor(h * 0.25) }, 'marginal', 1, 1),
  ];
  return definition(input, 'Dominant Field', 'One large textual field anchors several marginal witnesses.', regions, connect(input, regions, random, 2));
}

function nested(input: TextTopologyInput): TextTopologyDefinition {
  const random = new SeededRandom(deriveSeed(input.seed, 'text-topology:nested'));
  const w = input.controls.canvasWidth; const h = input.controls.canvasHeight;
  const regions = [
    makeRegion(input, random, 0, { x: 1, y: 2, width: w - 2, height: Math.floor(h * 0.62) }, 'dominant', 4, 2),
    makeRegion(input, random, 1, { x: 3, y: Math.floor(h * 0.68), width: Math.floor(w * 0.28), height: Math.floor(h * 0.22) }, 'supporting', 1, 1),
    makeRegion(input, random, 2, { x: Math.floor(w * 0.35), y: Math.floor(h * 0.68), width: Math.floor(w * 0.28), height: Math.floor(h * 0.22) }, 'supporting', 1, 1),
    makeRegion(input, random, 3, { x: Math.floor(w * 0.69), y: Math.floor(h * 0.68), width: Math.floor(w * 0.25), height: Math.floor(h * 0.22) }, 'marginal', 1, 1),
  ];
  return definition(input, 'Nested', 'A large frame makes room for a complete Quilt inside the Quilt.', regions, connect(input, regions, random, 2));
}

function brokenGrid(input: TextTopologyInput): TextTopologyDefinition {
  const random = new SeededRandom(deriveSeed(input.seed, 'text-topology:broken-grid'));
  const w = input.controls.canvasWidth; const h = input.controls.canvasHeight;
  const regions = [
    makeRegion(input, random, 0, { x: 1, y: 2, width: Math.floor(w * 0.36), height: Math.floor(h * 0.38) }, 'dominant', 2, 1),
    makeRegion(input, random, 1, { x: Math.floor(w * 0.4), y: 2, width: Math.floor(w * 0.56), height: Math.floor(h * 0.22) }, 'supporting', 2, 1),
    makeRegion(input, random, 2, { x: 1, y: Math.floor(h * 0.48), width: Math.floor(w * 0.22), height: Math.floor(h * 0.38) }, 'marginal', 1, 1),
    makeRegion(input, random, 3, { x: Math.floor(w * 0.3), y: Math.floor(h * 0.55), width: Math.floor(w * 0.34), height: Math.floor(h * 0.31) }, 'supporting', 1, 1),
    makeRegion(input, random, 5, { x: Math.floor(w * 0.64), y: Math.floor(h * 0.55), width: Math.max(3, Math.floor(w * 0.05)), height: Math.floor(h * 0.25) }, 'void', 1, 1),
    makeRegion(input, random, 4, { x: Math.floor(w * 0.7), y: Math.floor(h * 0.43), width: Math.floor(w * 0.26), height: Math.floor(h * 0.43) }, 'supporting', 1, 1),
  ];
  return definition(input, 'Broken Grid', 'Mostly aligned fields leave deliberate absences and open walls.', regions, connect(input, regions, random, 3));
}

function columnar(input: TextTopologyInput): TextTopologyDefinition {
  const random = new SeededRandom(deriveSeed(input.seed, 'text-topology:columnar'));
  const w = input.controls.canvasWidth; const h = input.controls.canvasHeight;
  const first = Math.floor(w * 0.27); const second = Math.floor(w * 0.53);
  const regions = [
    makeRegion(input, random, 0, { x: 1, y: 2, width: first - 2, height: h - 5 }, 'dominant', 1, 3),
    makeRegion(input, random, 1, { x: first + 1, y: 2, width: second - first - 1, height: Math.floor(h * 0.38) }, 'supporting', 1, 1),
    makeRegion(input, random, 2, { x: first + 1, y: Math.floor(h * 0.45), width: second - first - 1, height: Math.floor(h * 0.4) }, 'marginal', 1, 1),
    makeRegion(input, random, 3, { x: second + 1, y: 2, width: w - second - 2, height: h - 5 }, 'supporting', 1, 2),
  ];
  return definition(input, 'Columnar', 'Vertical bands hold different speeds of reading.', regions, connect(input, regions, random, 2));
}

function horizontalScore(input: TextTopologyInput): TextTopologyDefinition {
  const random = new SeededRandom(deriveSeed(input.seed, 'text-topology:horizontal-score'));
  const w = input.controls.canvasWidth; const h = input.controls.canvasHeight;
  const band = Math.floor((h - 6) / 3);
  const regions = [
    makeRegion(input, random, 0, { x: 1, y: 2, width: w - 2, height: band }, 'dominant', 4, 1),
    makeRegion(input, random, 1, { x: 1, y: 3 + band, width: Math.floor(w * 0.62), height: band }, 'supporting', 2, 1),
    makeRegion(input, random, 2, { x: Math.floor(w * 0.65), y: 3 + band, width: w - Math.floor(w * 0.65) - 1, height: band }, 'marginal', 1, 1),
    makeRegion(input, random, 3, { x: 1, y: 4 + band * 2, width: w - 2, height: h - 6 - band * 2 }, 'supporting', 4, 1),
  ];
  return definition(input, 'Horizontal Score', 'Wide textual bands emphasize progression, return, and rhythm.', regions, connect(input, regions, random, 2));
}

function atlas(input: TextTopologyInput): TextTopologyDefinition {
  const random = new SeededRandom(deriveSeed(input.seed, 'text-topology:atlas'));
  const w = input.controls.canvasWidth; const h = input.controls.canvasHeight;
  const regions = [
    makeRegion(input, random, 0, { x: Math.floor(w * 0.28), y: Math.floor(h * 0.25), width: Math.floor(w * 0.4), height: Math.floor(h * 0.43) }, 'dominant', 2, 2),
    makeRegion(input, random, 1, { x: 1, y: 2, width: Math.floor(w * 0.22), height: Math.floor(h * 0.2) }, 'marginal', 1, 1),
    makeRegion(input, random, 2, { x: Math.floor(w * 0.73), y: 2, width: w - Math.floor(w * 0.73) - 1, height: Math.floor(h * 0.22) }, 'supporting', 1, 1),
    makeRegion(input, random, 3, { x: 1, y: Math.floor(h * 0.72), width: Math.floor(w * 0.21), height: Math.floor(h * 0.2) }, 'marginal', 1, 1),
    makeRegion(input, random, 4, { x: Math.floor(w * 0.72), y: Math.floor(h * 0.7), width: w - Math.floor(w * 0.72) - 1, height: Math.floor(h * 0.22) }, 'marginal', 1, 1),
    makeRegion(input, random, 5, { x: Math.floor(w * 0.08), y: Math.floor(h * 0.42), width: Math.floor(w * 0.14), height: Math.floor(h * 0.17) }, 'marginal', 1, 1),
    makeRegion(input, random, 6, { x: Math.floor(w * 0.8), y: Math.floor(h * 0.42), width: Math.floor(w * 0.13), height: Math.floor(h * 0.17) }, 'marginal', 1, 1),
  ];
  return definition(input, 'Atlas', 'Small related regions orbit one or more larger anchors.', regions, connect(input, regions, random, 4));
}

function palimpsest(input: TextTopologyInput): TextTopologyDefinition {
  const random = new SeededRandom(deriveSeed(input.seed, 'text-topology:palimpsest'));
  const w = input.controls.canvasWidth; const h = input.controls.canvasHeight;
  const regions = [
    makeRegion(input, random, 0, { x: 1, y: 2, width: Math.floor(w * 0.66), height: Math.floor(h * 0.56) }, 'dominant', 3, 2),
    makeRegion(input, random, 1, { x: Math.floor(w * 0.2), y: Math.floor(h * 0.4), width: Math.floor(w * 0.62), height: Math.floor(h * 0.48) }, 'supporting', 2, 2),
    makeRegion(input, random, 2, { x: Math.floor(w * 0.58), y: 2, width: Math.floor(w * 0.37), height: Math.floor(h * 0.25) }, 'marginal', 1, 1),
    makeRegion(input, random, 3, { x: 1, y: Math.floor(h * 0.75), width: Math.floor(w * 0.3), height: Math.floor(h * 0.16) }, 'marginal', 1, 1),
    makeRegion(input, random, 4, { x: Math.floor(w * 0.68), y: Math.floor(h * 0.68), width: Math.floor(w * 0.27), height: Math.floor(h * 0.23) }, 'marginal', 1, 1),
  ];
  return definition(input, 'Palimpsest', 'Aligned strata repeat and overwrite without leaving the text plane.', regions, connect(input, regions, random, 3), true);
}

const STRATEGIES: Record<TopologyFamily, (input: TextTopologyInput) => TextTopologyDefinition> = { 'classic-grid': classicGrid, mosaic, 'dominant-field': dominantField, nested, 'broken-grid': brokenGrid, columnar, 'horizontal-score': horizontalScore, atlas, palimpsest };

export function generateTopology(input: TextTopologyInput): TextTopologyDefinition { return STRATEGIES[input.family](input); }
export const topologyStrategies = STRATEGIES;
