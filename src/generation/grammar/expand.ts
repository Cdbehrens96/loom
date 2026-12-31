import type {
  CompositionDNA,
  ProceduralComposition,
  ProceduralNode,
  SemanticField,
  TextCellBounds,
} from '../../domain/types';
import type { TextTopologyDefinition } from '../topologies';
import type { ColonyPart } from '../motifs/colony';
import type { Motif } from '../motifs/library';
import { hashSeed, SeededRandom, stableId } from '../../utils/seededRandom';

// A subject supplies a cast. The largest panel gets a lead, and the
// supporting panels draw without replacement before the cast can repeat.
const casts: [RegExp, Motif[]][] = [
  [
    /ocean|tide|flood|river|sea/,
    ['bell', 'moon', 'crystal', 'beacon', 'tide', 'birds', 'village', 'gate', 'orb', 'peaks', 'walker'],
  ],
  [
    /garden|forest|root|fungus/,
    ['spores', 'moth', 'roots', 'shrine', 'forest', 'pilgrims', 'moon', 'birds', 'walker', 'peaks', 'loom', 'bell'],
  ],
  [
    /archive|machine|engine|signal/,
    [
      'walker',
      'relay',
      'loom',
      'memory',
      'gate',
      'crystal',
      'roots',
      'beacon',
      'orb',
      'village',
      'moth',
      'bell',
      'shrine',
    ],
  ],
  [
    /city|cathedral|monastery|ruins/,
    ['shrine', 'village', 'gate', 'walker', 'pilgrims', 'relay', 'forest', 'beacon', 'memory', 'moon', 'peaks', 'loom'],
  ],
  [/.*/, ['orb', 'moth', 'crystal', 'moon', 'beacon', 'pilgrims', 'peaks', 'walker', 'birds', 'gate', 'tide', 'bell']],
];

export function expandComposition(
  seed: string,
  semantic: SemanticField,
  dna: CompositionDNA,
  topology: TextTopologyDefinition,
  nodeBudget: number,
  depth: number,
): ProceduralComposition {
  const random = new SeededRandom(seed + dna.genome.silhouette);
  const cast = casts.find(([pattern]) => pattern.test(semantic.subject.toLowerCase()))![1];
  const lead = random.pick(cast.slice(0, 4));
  const others = random.shuffle(cast.filter((kind) => kind !== lead));
  const nodes: ProceduralNode[] = [];
  function add(
    id: string,
    kind: ProceduralNode['kind'],
    role: string,
    bounds: TextCellBounds,
    parent?: ProceduralNode,
  ) {
    const { x, y, width, height } = bounds;
    const level = parent ? parent.depth + 1 : 0;
    const node: ProceduralNode = {
      id,
      kind,
      role,
      seed: stableId(seed, kind, nodes.length),
      parentId: parent?.id,
      depth: level,
      scale: level < 2 ? 'macro' : level === 2 ? 'meso' : 'motif',
      bounds: { x, y, width, height },
      minimum: { width: 1, height: 1 },
      anchors: { interior: { x: x + Math.floor(width / 2), y: y + Math.floor(height / 2) } },
      material: dna.materialProfile[level % dna.materialProfile.length] ?? 'paper',
      visualWeight: (width * height) / (topology.width * topology.height),
      density: dna.densityProfile.structure,
      repetition: { count: 1, interval: 1, interruption: 0, phase: 0 },
      tags: [role],
      motifFamily: kind === 'motif' ? role : undefined,
    };
    nodes.push(node);
    return node;
  }
  const root = add(stableId(seed, 'composition'), 'composition', semantic.subject, {
    x: 0,
    y: 0,
    width: topology.width,
    height: topology.height,
  });
  let subscene = depth > 0 && (topology.family === 'nested' || random.bool(dna.recursiveProfile.chance));
  const wide = random.shuffle<Motif>(['village', 'forest', 'peaks', 'tide', 'birds', 'relay', 'pilgrims', 'roots']);
  const tall = random.shuffle<Motif>(['beacon', 'shrine', 'bell', 'gate', 'roots']);
  const used = new Set<Motif | ColonyPart>();
  for (const panel of topology.regions) {
    const mass = add(panel.id, 'mass', panel.role, panel, root);
    const frame = add(panel.id + '-frame', 'structure', panel.borderMode, panel, mass);
    const inner = { x: panel.x + 1, y: panel.y + 1, width: panel.width - 2, height: panel.height - 2 };
    const focal = panel.role === 'dominant';
    if (topology.colony) {
      const parts: ColonyPart[] =
        panel.height > panel.width * 0.84
          ? ['vault', 'cocoon']
          : panel.width > panel.height * 2.75
            ? ['choir', 'hive']
            : ['larva', 'crown', 'cocoon', 'hive'];
      const available = parts.filter((part) => !used.has(part));
      const part = focal && parts.includes('hive') ? 'hive' : random.pick(available.length ? available : parts);
      used.add(part);
      panel.semanticFocus = part;
      add(panel.id + '-motif', 'motif', part, panel, frame);
      continue;
    }
    if (subscene && !focal && inner.width >= 20 && inner.height >= 10) {
      add(panel.id + '-child', 'subscene', 'nested', inner, frame);
      subscene = false;
      continue;
    }
    const pool = inner.width > inner.height * 3.6 ? wide : inner.height > inner.width ? tall : others;
    const motif =
      focal && (pool === others || pool.includes(lead))
        ? lead
        : (pool.find((kind) => !used.has(kind) && kind !== lead) ?? random.pick(pool));
    used.add(motif);
    panel.semanticFocus = motif;
    add(panel.id + '-motif', 'motif', motif, inner, frame);
  }
  const relationships = topology.relationships.map(({ id, fromId, toId, glyph, relation }) => ({
    id,
    fromId,
    toId,
    glyph,
    relation: relation === 'exchange' ? ('echo' as const) : (relation as 'flow' | 'threshold' | 'tension' | 'echo'),
    strength: 1,
  }));
  return {
    version: '1.0',
    dna,
    rootId: root.id,
    nodes,
    relationships,
    history: [],
    budgets: {
      nodes: nodeBudget,
      grammarExpansions: topology.regions.length,
      motifs: topology.regions.length,
      decorators: 0,
      subscenes: 1,
    },
    passes: [topology.colony ? 'colony' : 'panels', 'motifs', 'links'],
    signature: hashSeed(nodes.map((n) => [n.role, n.bounds.width, n.bounds.height].join(':')).join('|')).toString(16),
  };
}
