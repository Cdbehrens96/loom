import type { CompositionGrammar, CompositionHistoryEvent, CompositionMaterial, CompositionScale, CompositionDNA, ProceduralComposition, ProceduralNode, ProceduralRelationship, SemanticField, Seed, TextCellBounds } from '../../domain/types';
import type { GenerationControls } from '../../domain/types';
import type { TextTopologyDefinition } from '../topologies/text';
import { deriveSeed, SeededRandom, stableId } from '../../utils/seededRandom';
import { generateSilhouette, generateVoids, localDialect, rhythmValue, subdivideMass } from '../composition/programs';

type ExpansionInput = { seed: Seed; semantic: SemanticField; dna: CompositionDNA; topology: TextTopologyDefinition; controls: GenerationControls; depth: number; nodeBudget: number };

function bounded(bounds: TextCellBounds, width: number, height: number): TextCellBounds {
  const safeWidth = Math.max(1, Math.min(Math.round(bounds.width), width));
  const safeHeight = Math.max(1, Math.min(Math.round(bounds.height), height - 1));
  return { x: Math.max(0, Math.min(width - safeWidth, Math.round(bounds.x))), y: Math.max(1, Math.min(height - safeHeight - 1, Math.round(bounds.y))), width: safeWidth, height: safeHeight };
}

function anchors(bounds: TextCellBounds): ProceduralNode['anchors'] {
  return { top: { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y }, bottom: { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y + bounds.height - 1 }, left: { x: bounds.x, y: bounds.y + Math.floor(bounds.height / 2) }, right: { x: bounds.x + bounds.width - 1, y: bounds.y + Math.floor(bounds.height / 2) }, peak: { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y }, base: { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y + bounds.height - 1 }, interior: { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y + Math.floor(bounds.height / 2) }, platform: { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y + bounds.height - 1 }, cavity: { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y + Math.floor(bounds.height / 2) } };
}

function materialFor(dna: CompositionDNA, grammar: CompositionGrammar, index: number): CompositionMaterial {
  const preferred: Record<CompositionGrammar, CompositionMaterial> = { architectural: 'stone', organic: 'bone', geological: 'sediment', botanical: 'root', computational: 'metal', ritual: 'stone', cartographic: 'paper', signal: 'signal', ruin: 'sediment' };
  return index === 0 ? preferred[grammar] : dna.genome.materialSystem[index % dna.genome.materialSystem.length] ?? preferred[grammar];
}

function grammarFor(dna: CompositionDNA, random: SeededRandom, index: number): CompositionGrammar {
  const options = [dna.primaryGrammar, ...dna.secondaryGrammars];
  return random.pick(options.length ? options : [dna.primaryGrammar]);
}

function relationFor(dna: CompositionDNA): { relation: ProceduralRelationship['relation']; glyph: string } {
  const map: Record<CompositionDNA['genome']['connection'], { relation: ProceduralRelationship['relation']; glyph: string }> = { flow: { relation: 'flow', glyph: '⌁' }, support: { relation: 'support', glyph: '┴' }, root: { relation: 'root', glyph: '╲' }, path: { relation: 'path', glyph: '→' }, tension: { relation: 'tension', glyph: '╱' }, signal: { relation: 'signal', glyph: '⇌' }, threshold: { relation: 'threshold', glyph: '┼' }, echo: { relation: 'echo', glyph: '≈' } };
  return map[dna.genome.connection];
}

function candidateScore(bounds: TextCellBounds[], width: number, height: number): number {
  const occupied = new Set(bounds.flatMap((bound) => Array.from({ length: Math.max(1, Math.floor(bound.width / 4)) }, (_, index) => Math.floor((bound.x + index * 4) / Math.max(1, width / 8))))).size;
  const sizes = bounds.map((bound) => bound.width * bound.height);
  const mean = sizes.reduce((sum, size) => sum + size, 0) / Math.max(1, sizes.length);
  const variance = sizes.reduce((sum, size) => sum + Math.abs(size - mean), 0) / Math.max(1, sizes.length * mean);
  const edgeTouch = bounds.filter((bound) => bound.x < 3 || bound.y < 3 || bound.x + bound.width > width - 3 || bound.y + bound.height > height - 3).length;
  return occupied + variance * 9 + Math.min(3, edgeTouch) - Math.max(0, bounds.length - 8) * 0.4;
}

export function expandComposition(input: ExpansionInput): ProceduralComposition {
  const random = new SeededRandom(deriveSeed(input.seed, 'grammar-expansion')); const width = input.topology.width; const height = input.topology.height;
  const nodes: ProceduralNode[] = []; const relationships: ProceduralRelationship[] = []; const history: CompositionHistoryEvent[] = [];
  const budget = Math.max(40, Math.min(input.nodeBudget, 900));
  const addNode = (node: Omit<ProceduralNode, 'id' | 'seed' | 'anchors'> & { id?: string; seed?: Seed }): ProceduralNode | undefined => {
    if (nodes.length >= budget) return undefined;
    const bounds = bounded(node.bounds, width, height);
    const created: ProceduralNode = { ...node, id: node.id ?? stableId(input.seed, `composition-${node.kind}`, nodes.length), seed: node.seed ?? deriveSeed(input.seed, `composition-node:${nodes.length}`), bounds, anchors: anchors(bounds) };
    nodes.push(created); return created;
  };
  const relation = (from: ProceduralNode | undefined, to: ProceduralNode | undefined, relationName: ProceduralRelationship['relation'], glyph: string, strength = random.range(0.4, 1)): void => {
    if (!from || !to || from.id === to.id || relationships.length >= budget) return;
    relationships.push({ id: stableId(input.seed, 'composition-relationship', relationships.length), fromId: from.id, toId: to.id, relation: relationName, glyph, strength });
  };
  const root = addNode({ kind: 'composition', role: input.dna.worldArchetype, depth: 0, scale: 'macro', bounds: { x: 0, y: 0, width, height }, minimum: { width, height }, material: 'void', visualWeight: 1, density: input.dna.densityProfile.structure, repetition: { count: 1, interval: 1, interruption: 0, phase: 0 }, tags: ['root', `program:${input.dna.genome.topologyMode}`, `silhouette:${input.dna.genome.silhouette}`], recursiveEligible: false });
  if (!root) throw new Error('Composition root exceeded its node budget');

  const programContext = { width, height, seed: input.seed, genome: input.dna.genome, grammar: input.dna.primaryGrammar, material: materialFor(input.dna, input.dna.primaryGrammar, 0) };
  const candidates = Array.from({ length: 3 }, (_, index) => generateSilhouette({ ...programContext, seed: deriveSeed(input.seed, `macro-candidate:${index}`) }));
  const massesBounds = candidates.sort((a, b) => candidateScore(b, width, height) - candidateScore(a, width, height))[0] ?? generateSilhouette(programContext);
  const voidBounds = generateVoids(programContext, massesBounds);
  const voidNodes = voidBounds.map((bounds, index) => {
    return addNode({
      kind: 'void', role: input.dna.genome.voidSystem, depth: 1, scale: 'macro', bounds,
      minimum: { width: 2, height: 2 }, parentId: root.id, material: 'void', visualWeight: 0.35,
      density: input.dna.densityProfile.void, repetition: { count: 1, interval: 1, interruption: 0, phase: index },
      tags: ['intentional void', 'negative silhouette', `void:${input.dna.genome.voidSystem}`],
    });
  }).filter(Boolean) as ProceduralNode[];
  const massNodes: ProceduralNode[] = [];
  const structures: ProceduralNode[] = [];
  massesBounds.forEach((bounds, massIndex) => {
    if (nodes.length >= budget) return;
    const localRandom = new SeededRandom(deriveSeed(input.seed, `mass:${massIndex}`));
    const grammar = grammarFor(input.dna, localRandom, massIndex); const material = materialFor(input.dna, grammar, massIndex);
    const dialect = localDialect(input.dna.dialect, input.dna.genome, deriveSeed(input.seed, `mass-dialect:${massIndex}`));
    const exception = input.dna.genome.exceptionalEvents[massIndex % Math.max(1, input.dna.genome.exceptionalEvents.length)];
    const mass = addNode({ kind: 'mass', role: `${input.dna.genome.silhouette} mass ${massIndex + 1}`, depth: 1, scale: 'macro', bounds, minimum: { width: Math.min(6, bounds.width), height: Math.min(5, bounds.height) }, parentId: root.id, material, visualWeight: massIndex === 0 ? 1 : localRandom.range(0.4, 0.78), density: input.dna.densityProfile.structure * localRandom.range(0.72, 1.08), repetition: { count: 1, interval: 1, interruption: input.controls.disruptionIntensity, phase: localRandom.int(0, 4) }, tags: [grammar, `mass:${massIndex}`, `growth:${input.dna.genome.spatialGrowth}`, `program:${input.dna.genome.subdivision}`, exception ? `exception:${exception}` : ''], localDialect: dialect, recursiveEligible: false });
    if (!mass) return;
    massNodes.push(mass);
    const children = subdivideMass(bounds, input.dna.genome, deriveSeed(mass.seed, 'subdivision'));
    children.forEach((child, childIndex) => {
      if (!rhythmValue(input.dna.genome.repetition, childIndex, children.length, mass.seed)) return;
      const scale: CompositionScale = childIndex === 0 || child.bounds.width > bounds.width * 0.58 ? 'meso' : 'motif';
      const structure = addNode({ kind: scale === 'meso' ? 'structure' : 'segment', role: `${input.dna.genome.subdivision} ${massIndex + 1}.${childIndex + 1}`, depth: 2, scale, bounds: child.bounds, minimum: { width: Math.min(3, child.bounds.width), height: Math.min(3, child.bounds.height) }, parentId: mass.id, material, visualWeight: scale === 'meso' ? 0.72 : 0.42, density: mass.density * (scale === 'meso' ? 1 : 0.74), repetition: { count: Math.max(1, Math.min(9, Math.floor(child.bounds.width / 3))), interval: Math.max(2, Math.floor(child.bounds.width / (2 + (childIndex % 3)))), interruption: input.controls.disruptionIntensity * 0.52, phase: childIndex % 5 }, tags: [grammar, ...child.tags, `growth:${input.dna.genome.spatialGrowth}`, `rhythm:${input.dna.genome.repetition}`], localDialect: dialect, recursiveEligible: scale === 'meso' && child.bounds.width >= 16 && child.bounds.height >= 7 });
      if (structure) structures.push(structure);
    });
    const host = structures.filter((node) => node.parentId === mass.id && node.recursiveEligible)[0];
    if (host && input.dna.recursiveProfile.eligible && input.depth > 0 && (massIndex === 0 || localRandom.bool(input.dna.recursiveProfile.chance))) addNode({ kind: 'subscene', role: `host:${input.dna.genome.recursiveBehavior}`, depth: 3, scale: 'micro', bounds: { x: host.bounds.x + 2, y: host.bounds.y + 1, width: Math.max(1, host.bounds.width - 4), height: Math.max(1, host.bounds.height - 2) }, minimum: { width: 16, height: 7 }, parentId: host.id, material, visualWeight: 0.54, density: input.dna.densityProfile.motif, repetition: { count: 1, interval: 1, interruption: 0.22, phase: massIndex }, tags: ['recursive host', `relationship:${input.dna.genome.recursiveBehavior}`, 'integer-cell child'], localDialect: dialect, recursiveEligible: input.depth > 1 });
    const eventNode = input.dna.genome.historyOperators[(massIndex + 1) % input.dna.genome.historyOperators.length];
    if (eventNode && massIndex % 2 === 0) history.push({ id: stableId(input.seed, 'history', history.length), nodeId: mass.id, event: eventNode.includes('collapse') || eventNode.includes('remove') ? 'collapse' : eventNode.includes('repair') ? 'repair' : eventNode.includes('accrete') ? 'accretion' : input.dna.historyProfile === 'buried' ? 'burial' : input.dna.historyProfile === 'corrupted' ? 'signal-corruption' : 'erosion', severity: localRandom.range(0.24, 0.86), seed: deriveSeed(mass.seed, `history:${eventNode}`) });
  });
  if (input.depth > 0 && input.dna.recursiveProfile.eligible && !nodes.some((node) => node.kind === 'subscene')) {
    const host = structures.slice().sort((a, b) => b.bounds.width * b.bounds.height - a.bounds.width * a.bounds.height)[0] ?? massNodes.slice().sort((a, b) => b.bounds.width * b.bounds.height - a.bounds.width * a.bounds.height)[0];
    const hostBounds = host && host.bounds.width >= 16 && host.bounds.height >= 7 ? { x: host.bounds.x + 2, y: host.bounds.y + 1, width: host.bounds.width - 4, height: host.bounds.height - 2 } : { x: Math.floor(width * 0.5) - 8, y: Math.floor(height * 0.5) - 3, width: 16, height: 7 };
    addNode({ kind: 'subscene', role: `host:${input.dna.genome.recursiveBehavior}`, depth: 3, scale: 'micro', bounds: hostBounds, minimum: { width: 16, height: 7 }, parentId: host?.id ?? root.id, material: host?.material ?? 'signal', visualWeight: 0.5, density: input.dna.densityProfile.motif, repetition: { count: 1, interval: 1, interruption: 0.2, phase: 0 }, tags: ['recursive host', 'fallback aperture', `relationship:${input.dna.genome.recursiveBehavior}`], localDialect: host?.localDialect, recursiveEligible: input.depth > 1 });
  }
  const link = relationFor(input.dna);
  for (let index = 1; index < massNodes.length; index += 1) relation(massNodes[index - 1], massNodes[index], link.relation, link.glyph);
  structures.forEach((structure, index) => { if (index > 0 && structure.parentId !== structures[index - 1]?.parentId && input.dna.genome.connection === 'echo') relation(structures[index - 1], structure, 'echo', '≈', 0.35); });
  voidNodes.forEach((node, index) => { if (massNodes[index]) relation(node, massNodes[index], 'threshold', '┼', 0.42); });
  const signature = nodes.map((node) => `${node.kind}:${node.role}:${node.bounds.x},${node.bounds.y},${node.bounds.width},${node.bounds.height}:${node.material}:${node.tags.join(',')}`).join('|');
  return { version: '1.0', dna: input.dna, rootId: root.id, nodes, relationships, history, budgets: { nodes: budget, grammarExpansions: input.dna.hierarchyProfile.mesoCount * 6, motifs: input.dna.hierarchyProfile.motifCount, decorators: Math.floor(input.nodeBudget * 0.62), subscenes: input.dna.recursiveProfile.depth + 1 }, passes: ['semantic-field', 'art-direction', 'composition-genome', 'candidate-silhouettes', 'void-grammar', 'growth-program', 'subdivision-grammar', 'network-spatialization', 'local-dialects', 'history-operators'], signature };
}
