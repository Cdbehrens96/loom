import type { ArtDirection, CompositionDNA, CompositionGenome, CompositionGrammar, CompositionMaterial, GenerateInput, SemanticField, Seed } from '../../domain/types';
import { deriveSeed, SeededRandom, weightedPick } from '../../utils/seededRandom';

const GRAMMARS: CompositionGrammar[] = ['architectural', 'organic', 'geological', 'botanical', 'computational', 'ritual', 'cartographic', 'signal', 'ruin'];
const MATERIALS: CompositionMaterial[] = ['stone', 'wood', 'bone', 'root', 'metal', 'sediment', 'signal', 'void', 'paper', 'water'];
const SILHOUETTES: CompositionGenome['silhouette'][] = ['central-monument', 'stepped-pyramid', 'tapering-tower', 'inverted-tower', 'horizontal-megastructure', 'archipelago', 'clustered-settlement', 'branching-canopy', 'descending-roots', 'hanging-mass', 'cavity', 'ring-enclosure', 'corridor-network', 'mountain', 'valley', 'layered-terrace', 'twin-masses', 'fragmented-ruin', 'diagonal-ascent', 'cascade', 'radial-colony', 'counterweights', 'nested-enclosure', 'spine-attachments', 'field-monuments'];
const GROWTH: CompositionGenome['spatialGrowth'][] = ['accretion', 'branching', 'extrusion', 'stacking', 'terracing', 'budding', 'subdivision', 'erosion-first', 'path-following', 'gravity-driven', 'support-driven', 'radial-expansion', 'edge-colonization', 'cavity-carving', 'bridge-first', 'network-growth'];
const SUBDIVISIONS: CompositionGenome['subdivision'][] = ['floors', 'chambers', 'ribs', 'terraces', 'columns', 'bays', 'cavities', 'strata', 'nested-boxes', 'branching-limbs', 'cellular-partitions', 'conduits', 'shelves', 'platforms', 'tunnels', 'hanging-pods'];
const VOIDS: CompositionGenome['voidSystem'][] = ['central-chamber', 'vertical-chasm', 'horizontal-corridor', 'halo', 'courtyard', 'multiple-apertures', 'outside-sky', 'tunnel', 'wedge', 'irregular-fracture', 'nested-cavity', 'negative-silhouette', 'moat', 'breathing-band'];
const RHYTHMS: CompositionGenome['repetition'][] = ['constant', 'alternating', 'grouped', 'accelerating', 'decelerating', 'fibonacci', 'syncopated', 'mirrored', 'interrupted', 'clustered', 'sparse-to-dense', 'dense-to-sparse', 'echo-mutation'];

function textHas(field: SemanticField, values: string[]): boolean {
  const source = [...field.materials, ...field.forces, ...field.tensions, ...field.transformations, ...field.motifs, ...field.temporalStates].join(' ').toLowerCase();
  return values.some((value) => source.includes(value));
}

function grammarForSchool(school: ArtDirection['primarySchool']): CompositionGrammar {
  if (school === 'architectural' || school === 'brutalist' || school === 'monastic') return 'architectural';
  if (school === 'organic' || school === 'botanical' || school === 'noise-ecology') return 'botanical';
  if (school === 'geological' || school === 'oceanic') return 'geological';
  if (school === 'computational') return 'computational';
  if (school === 'signalist' || school === 'glitch') return 'signal';
  if (school === 'cartographic') return 'cartographic';
  if (school === 'ritual' || school === 'mythic') return 'ritual';
  if (school === 'expressionist' || school === 'dream-logic') return 'organic';
  return 'ruin';
}

function choosePrimary(random: SeededRandom, field: SemanticField, art: ArtDirection, mutationHint?: GenerateInput['mutationHint']): CompositionGrammar {
  const school = grammarForSchool(art.primarySchool);
  const semantic = textHas(field, ['root', 'growth', 'branch', 'leaf', 'garden']) ? ['botanical', 'organic'] : textHas(field, ['signal', 'wire', 'current', 'machine', 'processor']) ? ['signal', 'computational'] : textHas(field, ['stone', 'concrete', 'tower', 'cathedral', 'monument']) ? ['architectural', 'ritual'] : textHas(field, ['ash', 'ruin', 'collapse', 'abandoned', 'fading']) ? ['ruin', 'geological'] : [];
  if (mutationHint === 'change-primary-grammar' || mutationHint === 'reroll-composition-dna' || mutationHint === 'mutate-major-structure') return random.pick(GRAMMARS.filter((grammar) => grammar !== school));
  return weightedPick(random, GRAMMARS.map((grammar) => ({ value: grammar, weight: grammar === school ? 2.4 : semantic.includes(grammar) ? 2.1 : 0.8 })));
}

function materialProfile(random: SeededRandom, field: SemanticField, primary: CompositionGrammar): CompositionMaterial[] {
  const values: CompositionMaterial[] = [];
  const add = (material: CompositionMaterial) => { if (!values.includes(material)) values.push(material); };
  const source = field.materials.join(' ').toLowerCase();
  if (/stone|concrete|brick|clay/.test(source)) add('stone');
  if (/wood|bark|paper|thread/.test(source)) add('wood');
  if (/bone|body|tooth|shell/.test(source)) add('bone');
  if (/root|leaf|plant|fung/.test(source)) add('root');
  if (/metal|copper|rust|wire|current/.test(source)) add('metal');
  if (/ash|dust|soil|sediment|silt/.test(source)) add('sediment');
  if (/signal|static|wave|pulse/.test(source)) add('signal');
  const grammarMaterial: Record<CompositionGrammar, CompositionMaterial> = { architectural: 'stone', organic: 'bone', geological: 'sediment', botanical: 'root', computational: 'metal', ritual: 'stone', cartographic: 'paper', signal: 'signal', ruin: 'sediment' };
  add(grammarMaterial[primary]);
  for (const material of random.shuffle(MATERIALS)) add(material);
  return values.slice(0, 4 + random.int(0, 2));
}

function motifFamilies(primary: CompositionGrammar, secondary: CompositionGrammar[], occupation: CompositionDNA['occupationMode']): string[] {
  const families: Record<CompositionGrammar, string[]> = {
    architectural: ['window', 'arch', 'ledge', 'stair', 'doorway', 'column'], organic: ['eye', 'tendril', 'cavity', 'branch', 'colony', 'spine'], geological: ['strata', 'cavern', 'sediment', 'crack', 'deposit', 'shelf'], botanical: ['root', 'branch', 'leaf-cluster', 'blossom', 'pod', 'nest'], computational: ['relay', 'conduit', 'terminal', 'rack', 'vent', 'sensor'], ritual: ['shrine', 'altar', 'sigil', 'gate', 'procession', 'votive'], cartographic: ['dwelling', 'road', 'watchpost', 'platform', 'bridge', 'marker'], signal: ['conduit', 'relay', 'antenna', 'pulse', 'terminal', 'signal-chain'], ruin: ['broken-window', 'rubble', 'scar', 'repair', 'nest', 'crack'],
  };
  const result = [...families[primary]];
  for (const grammar of secondary) for (const family of families[grammar]) if (!result.includes(family)) result.push(family);
  if (occupation === 'pilgrimage') result.push('procession');
  if (occupation === 'working' || occupation === 'signal-traffic') result.push('figure');
  return [...new Set(result)].slice(0, 16);
}

function pickWeighted<T>(random: SeededRandom, values: readonly T[], preferred: T | undefined): T {
  return weightedPick(random, values.map((value) => ({ value, weight: value === preferred ? 2.2 : 1 })));
}

export function buildCompositionDNA(seed: Seed, semantic: SemanticField, art: ArtDirection, presetId: string, controls: ArtDirection['controls'], mutationHint?: GenerateInput['mutationHint']): CompositionDNA {
  const random = new SeededRandom(deriveSeed(seed, 'composition-genome'));
  const primary = choosePrimary(random, semantic, art, mutationHint);
  const secondary = random.shuffle(GRAMMARS.filter((grammar) => grammar !== primary)).slice(0, random.int(1, 3));
  const orientation = random.pick(['vertical', 'horizontal', 'clustered', 'branching', 'radial'] as const);
  const symmetry = controls.asymmetry < 0.35 ? random.pick(['bilateral', 'near-symmetry', 'stepped'] as const) : random.pick(['broken', 'asymmetrical', 'stepped', 'near-symmetry', 'radial-suggestion'] as const);
  const occupation: CompositionDNA['occupationMode'] = textHas(semantic, ['pilgrim', 'ritual', 'monastery', 'shrine']) ? 'pilgrimage' : textHas(semantic, ['worker', 'machine', 'repair', 'processor']) ? 'working' : textHas(semantic, ['swarm', 'colony', 'fungus', 'insect']) ? 'swarm' : textHas(semantic, ['signal', 'pulse', 'carrier']) ? 'signal-traffic' : textHas(semantic, ['garden', 'root', 'growth']) ? 'overgrown' : random.pick(['quiet', 'settled', 'working', 'overgrown'] as const);
  const history: CompositionDNA['historyProfile'] = mutationHint === 'age-structure' ? 'ruined' : mutationHint === 'restore-structure' ? 'repaired' : textHas(semantic, ['abandoned', 'erosion', 'fading', 'collapse']) ? random.pick(['weathered', 'ruined', 'buried', 'corrupted'] as const) : random.pick(['preserved', 'young', 'weathered', 'repaired', 'buried'] as const);
  const atmosphere: CompositionDNA['atmosphericProfile'] = textHas(semantic, ['signal', 'static', 'noise']) ? 'static' : textHas(semantic, ['water', 'ocean', 'rain', 'flood']) ? 'rain' : textHas(semantic, ['fungus', 'spore']) ? 'spores' : textHas(semantic, ['star', 'observatory', 'night']) ? 'stars' : random.pick(['clear', 'dust', 'sediment', 'sparks'] as const);
  const materials = materialProfile(random, semantic, primary);
  const silhouette = pickWeighted(random, SILHOUETTES, orientation === 'vertical' ? 'tapering-tower' : orientation === 'horizontal' ? 'horizontal-megastructure' : orientation === 'branching' ? 'branching-canopy' : orientation === 'radial' ? 'radial-colony' : 'clustered-settlement');
  const voidSystem = pickWeighted(random, VOIDS, controls.negativeSpaceRatio > 0.36 ? 'outside-sky' : undefined);
  const growth = pickWeighted(random, GROWTH, orientation === 'branching' ? 'branching' : orientation === 'radial' ? 'radial-expansion' : undefined);
  const subdivision = random.pick(SUBDIVISIONS);
  const topologyMode = random.pick(['topology-guided', 'freeform-growth', 'network-spatialized', 'void-first', 'hybrid'] as const);
  const motifEcology = controls.motifRepetition > 0.75 ? random.pick(['layered', 'nested', 'colonizing', 'industrial', 'inhabited'] as const) : random.pick(['sparse', 'layered', 'nested', 'ritual', 'residual'] as const);
  const complexityBudget = Math.round(0.62 + random.range(0, 0.36));
  const surpriseBudget = Math.min(0.95, 0.12 + random.range(0, 0.55) + (controls.disruptionIntensity * 0.2));
  const genome: CompositionGenome = {
    semanticTheme: semantic.subject,
    silhouette,
    spatialGrowth: growth,
    subdivision,
    attachment: random.pick(['gravity', 'support', 'invasion', 'orbit', 'threshold', 'suspension', 'edge-colonization'] as const),
    connection: random.pick(['flow', 'support', 'root', 'path', 'tension', 'signal', 'threshold', 'echo'] as const),
    repetition: random.pick(RHYTHMS),
    symmetry,
    balance: random.pick(['focal', 'distributed', 'counterweighted', 'diagonal', 'unstable'] as const),
    verticality: orientation === 'vertical' ? random.range(0.7, 1) : orientation === 'horizontal' ? random.range(0.05, 0.35) : random.range(0.2, 0.85),
    porosity: Math.min(0.92, controls.negativeSpaceRatio * 0.7 + random.range(0.08, 0.58)),
    enclosure: random.range(0.12, 0.92),
    fragmentation: random.range(0.08, 0.88),
    aggregation: random.range(0.12, 0.95),
    hierarchy: { macro: random.range(0.72, 1), meso: random.range(0.36, 0.9), motif: random.range(0.18, 0.75), micro: random.range(0.06, 0.42) },
    scaleDistribution: [random.range(0.65, 1), random.range(0.3, 0.92), random.range(0.12, 0.64), random.range(0.04, 0.38)],
    materialSystem: materials,
    motifEcology,
    voidSystem,
    historyOperators: random.shuffle(['remove-cells', 'break-runs', 'collapse-down', 'expose-interior', 'attach-repair', 'accrete-over-old', 'debris-field', 'seal-opening', 'reopen-opening']).slice(0, random.int(2, 5)),
    exceptionalEvents: random.shuffle(['enormous-aperture', 'missing-floor', 'leaning-mass', 'bridge-to-nothing', 'absurd-shrine', 'dark-chamber', 'dense-colony', 'root-invasion', 'detached-satellite', 'deep-recursion', 'damaged-symmetry', 'isolated-figure', 'massive-void']).slice(0, random.int(1, 3)),
    dialectSystem: random.pick(['inheritance', 'districts', 'strata', 'bilingual', 'monoculture'] as const),
    localDialectVariance: random.range(0.08, 0.48),
    recursiveBehavior: random.pick(['echo', 'inversion', 'continuation', 'secret', 'fractal'] as const),
    topologyMode,
    complexityBudget,
    surpriseBudget,
    legacyPanelExpression: topologyMode === 'topology-guided' ? random.pick(['structural', 'subordinate', 'exposed'] as const) : random.pick(['subordinate', 'disabled', 'exposed'] as const),
    palette: { mode: random.bool(0.35) ? 'monochrome' : 'density', size: random.int(2, 8), hue: random.range(0, 360), span: random.range(18, 100), chroma: random.range(0.08, 0.65), lightness: random.range(0.38, 0.72), direction: random.pick(['lightness', 'chroma', 'inverted'] as const) },
  };
  const structureGlyphs = primary === 'organic' || primary === 'botanical' ? ['/', '\\', '(', ')', '~', '|'] : primary === 'signal' || primary === 'computational' ? ['+', '-', '=', '|', '[', ']', '#'] : ['/', '\\', '|', '_', '-', '=', '[', ']', '#'];
  return {
    worldArchetype: `${silhouette.replaceAll('-', ' ')} / ${growth.replaceAll('-', ' ')}`,
    primaryGrammar: primary,
    secondaryGrammars: secondary,
    dominantOrientation: orientation,
    symmetryMode: symmetry,
    hierarchyProfile: { macroCount: 1 + random.int(0, 2), mesoCount: 4 + random.int(0, 8), motifCount: 10 + random.int(0, 28), microCount: 5 + random.int(0, 18), residue: 0.12 + random.range(0, 0.32) },
    densityProfile: { structure: Math.min(0.92, controls.density * 0.72 + 0.16), motif: Math.min(0.94, controls.motifRepetition * 0.68 + 0.15), atmosphere: Math.min(0.48, controls.negativeSpaceRatio * 0.72), void: Math.min(0.9, controls.negativeSpaceRatio + 0.1) },
    scaleProfile: { macro: 1, meso: genome.scaleDistribution[1], motif: genome.scaleDistribution[2], micro: genome.scaleDistribution[3], residue: 0.06 },
    materialProfile: materials,
    motifFamilies: motifFamilies(primary, secondary, occupation),
    occupationMode: occupation,
    historyProfile: history,
    atmosphericProfile: atmosphere,
    recursiveProfile: { eligible: controls.recursionDepth > 0, depth: controls.recursionDepth, chance: Math.min(0.92, 0.18 + genome.surpriseBudget * 0.55) },
    dialect: { structural: structureGlyphs, density: primary === 'signal' ? ['.', ':', '#', '+'] : ['.', ':', '*', '#', '%'], ornament: controls.wordlessMode ? ['+', '^', '*', '·'] : primary === 'ritual' ? ['o', '^', 'v', '✦'] : ['+', 'o', '*', 'x'], atmosphere: ['.', ':', "'", '`', '*'], inhabitant: controls.wordlessMode ? ['·', '+', '|', '/'] : ['o', 'v', '^', 'i'] },
    genome,
  };
}
