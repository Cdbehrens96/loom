import type { CompositionGrammar, CompositionHistoryEvent, CompositionMaterial, CompositionScale, CompositionDNA, ProceduralComposition, ProceduralNode, ProceduralRelationship, SemanticField, Seed, TextCellBounds } from '../../domain/types';
import type { GenerationControls } from '../../domain/types';
import type { TextTopologyDefinition, TextRegionPlan } from '../topologies/text';
import { clamp, deriveSeed, SeededRandom, stableId } from '../../utils/seededRandom';

type ExpansionInput = { seed: Seed; semantic: SemanticField; dna: CompositionDNA; topology: TextTopologyDefinition; controls: GenerationControls; depth: number; nodeBudget: number };

function bounded(bounds: TextCellBounds, width: number, height: number): TextCellBounds {
  const x = clamp(Math.round(bounds.x), 0, Math.max(0, width - 1));
  const y = clamp(Math.round(bounds.y), 0, Math.max(0, height - 1));
  return { x, y, width: clamp(Math.round(bounds.width), 1, Math.max(1, width - x)), height: clamp(Math.round(bounds.height), 1, Math.max(1, height - y)) };
}

function inset(bounds: TextCellBounds, amount = 1): TextCellBounds {
  return { x: bounds.x + amount, y: bounds.y + amount, width: Math.max(1, bounds.width - amount * 2), height: Math.max(1, bounds.height - amount * 2) };
}

function anchors(bounds: TextCellBounds): ProceduralNode['anchors'] {
  return {
    top: { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y },
    bottom: { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y + bounds.height - 1 },
    left: { x: bounds.x, y: bounds.y + Math.floor(bounds.height / 2) },
    right: { x: bounds.x + bounds.width - 1, y: bounds.y + Math.floor(bounds.height / 2) },
    peak: { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y },
    base: { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y + bounds.height - 1 },
    interior: { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y + Math.floor(bounds.height / 2) },
    platform: { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y + bounds.height - 1 },
  };
}

function materialFor(dna: CompositionDNA, grammar: CompositionGrammar, index: number): CompositionMaterial {
  const preferred: Record<CompositionGrammar, CompositionMaterial> = { architectural: 'stone', organic: 'bone', geological: 'sediment', botanical: 'root', computational: 'metal', ritual: 'stone', cartographic: 'paper', signal: 'signal', ruin: 'sediment' };
  return index === 0 ? preferred[grammar] : dna.materialProfile[index % dna.materialProfile.length] ?? preferred[grammar];
}

function chooseGrammar(dna: CompositionDNA, index: number): CompositionGrammar {
  if (index === 0) return dna.primaryGrammar;
  return dna.secondaryGrammars.length ? dna.secondaryGrammars[(index - 1) % dna.secondaryGrammars.length] : dna.primaryGrammar;
}

export function expandComposition(input: ExpansionInput): ProceduralComposition {
  const random = new SeededRandom(deriveSeed(input.seed, 'grammar-expansion'));
  const width = input.topology.width;
  const height = input.topology.height;
  const nodes: ProceduralNode[] = [];
  const relationships: ProceduralRelationship[] = [];
  const history: CompositionHistoryEvent[] = [];
  const budget = Math.max(40, Math.min(input.nodeBudget, 900));
  const addNode = (node: Omit<ProceduralNode, 'id' | 'seed' | 'anchors'> & { id?: string; seed?: Seed }): ProceduralNode | undefined => {
    if (nodes.length >= budget) return undefined;
    const bounds = bounded(node.bounds, width, height);
    const created: ProceduralNode = { ...node, id: node.id ?? stableId(input.seed, `composition-${node.kind}`, nodes.length), seed: node.seed ?? deriveSeed(input.seed, `composition-node:${nodes.length}`), bounds, anchors: anchors(bounds) };
    nodes.push(created);
    return created;
  };
  const relation = (from: ProceduralNode | undefined, to: ProceduralNode | undefined, relationName: ProceduralRelationship['relation'], glyph: string): void => {
    if (!from || !to || from.id === to.id || relationships.length >= budget) return;
    relationships.push({ id: stableId(input.seed, 'composition-relationship', relationships.length), fromId: from.id, toId: to.id, relation: relationName, glyph, strength: 0.45 + random.range(0, 0.55) });
  };
  const root = addNode({ kind: 'composition', role: input.dna.worldArchetype, depth: 0, scale: 'macro', bounds: { x: 0, y: 0, width, height }, minimum: { width: width, height }, material: 'void', visualWeight: 1, density: input.dna.densityProfile.structure, repetition: { count: 1, interval: 1, interruption: 0, phase: 0 }, tags: ['root', input.dna.worldArchetype], recursiveEligible: false });
  const structuralNodes: ProceduralNode[] = [];

  const addStructure = (parent: ProceduralNode, role: string, bounds: TextCellBounds, grammar: CompositionGrammar, materialIndex: number, depth: number, scale: CompositionScale = 'meso', tags: string[] = []): ProceduralNode | undefined => {
    const structure = addNode({ kind: scale === 'meso' ? 'structure' : 'segment', role, depth, scale, bounds, minimum: { width: Math.min(5, Math.max(1, bounds.width)), height: Math.min(4, Math.max(1, bounds.height)) }, parentId: parent.id, material: materialFor(input.dna, grammar, materialIndex), visualWeight: scale === 'meso' ? 0.72 : 0.46, density: input.dna.densityProfile.structure * (scale === 'meso' ? 1 : 0.78), repetition: { count: Math.max(1, Math.min(7, Math.floor(bounds.width / 5))), interval: Math.max(2, Math.floor(bounds.width / 6)), interruption: input.controls.disruptionIntensity * 0.45, phase: materialIndex % 3 }, tags: [grammar, ...tags], recursiveEligible: scale === 'meso' && bounds.width >= 20 && bounds.height >= 9 });
    if (structure) structuralNodes.push(structure);
    return structure;
  };

  const expandRegion = (region: TextRegionPlan, index: number): void => {
    const grammar = chooseGrammar(input.dna, index);
    if (region.role === 'void') {
      addNode({ kind: 'void', role: region.semanticFocus, depth: 1, scale: 'macro', bounds: region, minimum: { width: 1, height: 1 }, parentId: root?.id, material: 'void', visualWeight: 0.35, density: input.dna.densityProfile.void, repetition: { count: 1, interval: 1, interruption: 0, phase: index }, tags: ['intentional void', 'negative silhouette'] });
      return;
    }
    const mass = addNode({ kind: 'mass', role: region.semanticFocus, depth: 1, scale: 'macro', bounds: region, minimum: { width: Math.min(8, region.width), height: Math.min(6, region.height) }, parentId: root?.id, material: materialFor(input.dna, grammar, index), visualWeight: region.role === 'dominant' || region.role === 'monument' ? 1 : 0.66, density: input.dna.densityProfile.structure, repetition: { count: 1, interval: 1, interruption: input.controls.disruptionIntensity, phase: index }, tags: [grammar, region.role, region.semanticFocus], recursiveEligible: false });
    if (!mass) return;
    const interior = inset(region, region.width >= 8 && region.height >= 6 ? 1 : 0);
    const largeEnough = interior.width >= 8 && interior.height >= 5;
    const centerX = interior.x + Math.floor(interior.width / 2);
    const bottom = interior.y + interior.height - 1;
    const structures: ProceduralNode[] = [];
    if (!largeEnough) {
      const pillar = addStructure(mass, 'compressed pillar', interior, grammar, index, 2, 'meso', ['beautiful failure', 'minimum viable form']);
      if (pillar) structures.push(pillar);
    } else if (grammar === 'architectural' || grammar === 'ritual' || grammar === 'ruin') {
      const mainWidth = clamp(Math.floor(interior.width * (input.dna.dominantOrientation === 'vertical' ? 0.42 : 0.58)), 5, interior.width);
      const mainHeight = clamp(Math.floor(interior.height * (input.dna.dominantOrientation === 'horizontal' ? 0.48 : 0.72)), 4, interior.height);
      const main = addStructure(mass, grammar === 'ritual' ? 'central shrine' : grammar === 'ruin' ? 'surviving archive' : 'central tower', { x: centerX - Math.floor(mainWidth / 2), y: bottom - mainHeight + 1, width: mainWidth, height: mainHeight }, grammar, 0, 2, 'meso', ['dominant mass']);
      if (main) structures.push(main);
      const sideWidth = Math.max(3, Math.floor(interior.width * 0.18));
      const left = addStructure(mass, grammar === 'ritual' ? 'votive annex' : 'left annex', { x: interior.x, y: bottom - Math.max(4, Math.floor(interior.height * 0.48)) + 1, width: sideWidth, height: Math.max(4, Math.floor(interior.height * 0.48)) }, grammar, 1, 2, 'meso', ['secondary mass']);
      const right = addStructure(mass, grammar === 'ruin' ? 'collapsed wing' : 'right annex', { x: interior.x + interior.width - sideWidth, y: bottom - Math.max(3, Math.floor(interior.height * 0.36)) + 1, width: sideWidth, height: Math.max(3, Math.floor(interior.height * 0.36)) }, grammar, 2, 2, 'meso', ['secondary mass', grammar === 'ruin' ? 'damaged' : 'balanced']);
      if (left) structures.push(left);
      if (right) structures.push(right);
      const foundation = addStructure(mass, 'shared foundation', { x: interior.x, y: bottom - 1, width: interior.width, height: Math.min(3, interior.height) }, grammar, 3, 2, 'motif', ['support']);
      if (foundation) structures.push(foundation);
    } else if (grammar === 'organic' || grammar === 'botanical') {
      const bodyWidth = clamp(Math.floor(interior.width * 0.28), 3, interior.width);
      const body = addStructure(mass, grammar === 'botanical' ? 'root trunk' : 'organism body', { x: centerX - Math.floor(bodyWidth / 2), y: interior.y + Math.floor(interior.height * 0.28), width: bodyWidth, height: Math.max(3, Math.floor(interior.height * 0.62)) }, grammar, 0, 2, 'meso', ['living mass']);
      if (body) structures.push(body);
      const leftBranch = addStructure(mass, 'left branching limb', { x: interior.x, y: interior.y, width: Math.max(3, Math.floor(interior.width * 0.5)), height: Math.max(3, Math.floor(interior.height * 0.55)) }, grammar, 1, 2, 'meso', ['branch']);
      const rightBranch = addStructure(mass, 'right branching limb', { x: centerX, y: interior.y + 1, width: Math.max(3, interior.x + interior.width - centerX), height: Math.max(3, Math.floor(interior.height * 0.45)) }, grammar, 2, 2, 'meso', ['branch']);
      if (leftBranch) structures.push(leftBranch);
      if (rightBranch) structures.push(rightBranch);
      const cavity = addStructure(mass, 'inhabited cavity', { x: centerX - Math.max(2, Math.floor(bodyWidth / 2)), y: interior.y + Math.floor(interior.height * 0.48), width: Math.max(3, bodyWidth), height: Math.max(2, Math.floor(interior.height * 0.18)) }, grammar, 3, 2, 'motif', ['cavity', 'recursive host']);
      if (cavity) structures.push(cavity);
    } else if (grammar === 'geological') {
      const chamber = addStructure(mass, 'pressure chamber', { x: interior.x + Math.floor(interior.width * 0.2), y: interior.y + Math.floor(interior.height * 0.18), width: Math.max(5, Math.floor(interior.width * 0.58)), height: Math.max(4, Math.floor(interior.height * 0.48)) }, grammar, 0, 2, 'meso', ['cavity']);
      if (chamber) structures.push(chamber);
      for (let layer = 0; layer < 3; layer += 1) {
        const strata = addStructure(mass, `strata ${layer + 1}`, { x: interior.x, y: bottom - layer * 2, width: interior.width, height: Math.min(2, interior.height) }, grammar, layer + 1, 2, 'motif', ['horizontal strata']);
        if (strata) structures.push(strata);
      }
    } else {
      const coreWidth = clamp(Math.floor(interior.width * 0.38), 5, interior.width);
      const core = addStructure(mass, grammar === 'signal' ? 'relay core' : 'processor monument', { x: centerX - Math.floor(coreWidth / 2), y: interior.y + Math.floor(interior.height * 0.2), width: coreWidth, height: Math.max(4, Math.floor(interior.height * 0.56)) }, grammar, 0, 2, 'meso', ['core']);
      if (core) structures.push(core);
      const moduleWidth = Math.max(3, Math.floor(interior.width * 0.2));
      const left = addStructure(mass, 'left module bank', { x: interior.x, y: bottom - Math.max(4, Math.floor(interior.height * 0.42)) + 1, width: moduleWidth, height: Math.max(4, Math.floor(interior.height * 0.42)) }, grammar, 1, 2, 'meso', ['module']);
      const right = addStructure(mass, 'right module bank', { x: interior.x + interior.width - moduleWidth, y: interior.y + Math.floor(interior.height * 0.12), width: moduleWidth, height: Math.max(4, Math.floor(interior.height * 0.5)) }, grammar, 2, 2, 'meso', ['module']);
      if (left) structures.push(left);
      if (right) structures.push(right);
    }
    for (let structureIndex = 1; structureIndex < structures.length; structureIndex += 1) relation(structures[structureIndex - 1], structures[structureIndex], grammar === 'botanical' || grammar === 'organic' ? 'root' : grammar === 'signal' || grammar === 'computational' ? 'signal' : 'support', grammar === 'botanical' || grammar === 'organic' ? '╲' : grammar === 'signal' ? '→' : '─');
    const main = structures.find((node) => node.tags.includes('dominant mass') || node.tags.includes('core') || node.tags.includes('living mass') || node.tags.includes('cavity')) ?? structures[0];
    const dominantHost = region.role === 'dominant' || region.role === 'monument';
    if (main && input.dna.recursiveProfile.eligible && input.depth > 0 && main.bounds.width >= 20 && main.bounds.height >= 9 && (dominantHost || random.bool(input.dna.recursiveProfile.chance * 0.6))) {
      addNode({ kind: 'subscene', role: 'semantic zoom', depth: 3, scale: 'micro', bounds: inset(main.bounds, Math.max(2, Math.floor(Math.min(main.bounds.width, main.bounds.height) * 0.18))), minimum: { width: 16, height: 7 }, parentId: main.id, material: main.material, visualWeight: 0.54, density: input.dna.densityProfile.motif, repetition: { count: 1, interval: 1, interruption: 0.25, phase: index }, tags: ['recursive host', 'integer-cell child'], recursiveEligible: input.depth > 1 });
    }
    if (main && input.dna.historyProfile !== 'preserved' && random.bool(0.42)) {
      const eventMap: Record<CompositionDNA['historyProfile'], CompositionHistoryEvent['event']> = { preserved: 'repair', young: 'accretion', weathered: 'erosion', ruined: 'collapse', buried: 'burial', repaired: 'repair', corrupted: 'signal-corruption' };
      history.push({ id: stableId(input.seed, 'history', history.length), nodeId: main.id, event: eventMap[input.dna.historyProfile], severity: random.range(0.25, 0.82), seed: deriveSeed(main.seed, 'history') });
    }
  };

  input.topology.regions.forEach(expandRegion);
  const masses = nodes.filter((node) => node.kind === 'mass');
  for (let index = 1; index < masses.length; index += 1) relation(masses[index - 1], masses[index], input.dna.occupationMode === 'signal-traffic' ? 'signal' : 'path', input.dna.occupationMode === 'signal-traffic' ? '⌁' : '→');
  const signature = nodes.map((node) => `${node.kind}:${node.role}:${node.bounds.x},${node.bounds.y},${node.bounds.width},${node.bounds.height}:${node.material}`).join('|');
  return { version: '1.0', dna: input.dna, rootId: root?.id ?? stableId(input.seed, 'composition-root', 0), nodes, relationships, history, budgets: { nodes: budget, grammarExpansions: input.dna.hierarchyProfile.mesoCount * 4, motifs: input.dna.hierarchyProfile.motifCount, decorators: Math.floor(input.nodeBudget * 0.55), subscenes: input.dna.recursiveProfile.depth + 1 }, passes: ['semantic-field', 'art-direction', 'world-concept', 'macro-topology', 'grammar-expansion', 'connection-grammar', 'structural-assembly', 'history'], signature };
}
