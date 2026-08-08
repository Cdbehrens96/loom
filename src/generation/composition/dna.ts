import type { ArtDirection, CompositionDNA, CompositionGrammar, CompositionMaterial, GenerateInput, SemanticField, Seed } from '../../domain/types';
import { deriveSeed, SeededRandom } from '../../utils/seededRandom';

const GRAMMARS: CompositionGrammar[] = ['architectural', 'organic', 'geological', 'botanical', 'computational', 'ritual', 'cartographic', 'signal', 'ruin'];
const WORLD_ARCHETYPES = ['vertical sanctuary', 'rootbound machine-city', 'weathered archive', 'signal settlement', 'buried observatory', 'ritual threshold', 'hollow organism', 'strata-bound garden', 'palimpsest fortress'];
const MATERIALS: CompositionMaterial[] = ['stone', 'wood', 'bone', 'root', 'metal', 'sediment', 'signal', 'void', 'paper', 'water'];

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

function choosePrimary(random: SeededRandom, field: SemanticField, art: ArtDirection, presetId: string, mutationHint?: GenerateInput['mutationHint']): CompositionGrammar {
  if (mutationHint === 'change-primary-grammar' || mutationHint === 'reroll-composition-dna' || mutationHint === 'mutate-major-structure') {
    const selected = grammarForSchool(art.primarySchool);
    return GRAMMARS[(GRAMMARS.indexOf(selected) + 1 + random.int(0, GRAMMARS.length - 2)) % GRAMMARS.length];
  }
  if (presetId === 'monumental' || presetId === 'architectural') return 'architectural';
  if (presetId === 'organic') return 'botanical';
  if (presetId === 'signal' || presetId === 'computational') return 'signal';
  if (presetId === 'cartographic' || presetId === 'atlas') return 'cartographic';
  if (presetId === 'mythic') return 'ritual';
  if (presetId === 'glitch') return 'ruin';
  if (textHas(field, ['root', 'growth', 'branch', 'leaf', 'garden'])) return random.bool(0.55) ? 'botanical' : 'organic';
  if (textHas(field, ['signal', 'wire', 'current', 'machine', 'processor'])) return random.bool(0.58) ? 'signal' : 'computational';
  if (textHas(field, ['stone', 'concrete', 'tower', 'cathedral', 'monument'])) return 'architectural';
  if (textHas(field, ['ash', 'ruin', 'collapse', 'abandoned', 'fading'])) return 'ruin';
  const selected = grammarForSchool(art.primarySchool);
  return selected;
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
  add(random.pick(MATERIALS.filter((material) => !values.includes(material))));
  return values.slice(0, 5);
}

function motifFamilies(primary: CompositionGrammar, secondary: CompositionGrammar[], occupation: CompositionDNA['occupationMode']): string[] {
  const families: Record<CompositionGrammar, string[]> = {
    architectural: ['window', 'arch', 'ledge', 'stair', 'doorway', 'column'],
    organic: ['eye', 'tendril', 'cavity', 'branch', 'colony', 'spine'],
    geological: ['strata', 'cavern', 'sediment', 'crack', 'deposit', 'shelf'],
    botanical: ['root', 'branch', 'leaf-cluster', 'blossom', 'pod', 'nest'],
    computational: ['relay', 'conduit', 'terminal', 'rack', 'vent', 'sensor'],
    ritual: ['shrine', 'altar', 'sigil', 'gate', 'procession', 'votive'],
    cartographic: ['dwelling', 'road', 'watchpost', 'platform', 'bridge', 'marker'],
    signal: ['conduit', 'relay', 'antenna', 'pulse', 'terminal', 'signal-chain'],
    ruin: ['broken-window', 'rubble', 'scar', 'repair', 'nest', 'crack'],
  };
  const result = [...families[primary]];
  for (const grammar of secondary) for (const family of families[grammar]) if (!result.includes(family)) result.push(family);
  if (occupation === 'pilgrimage') result.push('procession');
  if (occupation === 'working' || occupation === 'signal-traffic') result.push('figure');
  return [...new Set(result)].slice(0, 12);
}

export function buildCompositionDNA(seed: Seed, semantic: SemanticField, art: ArtDirection, presetId: string, controls: ArtDirection['controls'], mutationHint?: GenerateInput['mutationHint']): CompositionDNA {
  const random = new SeededRandom(deriveSeed(seed, 'composition-dna'));
  const primary = choosePrimary(random, semantic, art, presetId, mutationHint);
  const secondary = random.shuffle(GRAMMARS.filter((grammar) => grammar !== primary && (art.secondarySchools.some((school) => grammarForSchool(school) === grammar) || random.bool(0.3)))).slice(0, 2);
  const orientation = random.pick(['vertical', 'horizontal', 'clustered', 'branching', 'radial'] as const);
  const symmetry = controls.asymmetry < 0.35 ? random.pick(['bilateral', 'near-symmetry', 'stepped'] as const) : random.pick(['broken', 'asymmetrical', 'stepped', 'near-symmetry'] as const);
  const occupation = textHas(semantic, ['pilgrim', 'ritual', 'monastery', 'shrine']) ? 'pilgrimage' : textHas(semantic, ['worker', 'machine', 'repair', 'processor']) ? 'working' : textHas(semantic, ['swarm', 'colony', 'fungus', 'insect']) ? 'swarm' : textHas(semantic, ['signal', 'pulse', 'carrier']) ? 'signal-traffic' : textHas(semantic, ['garden', 'root', 'growth']) ? 'overgrown' : random.pick(['quiet', 'settled', 'working'] as const);
  const history: CompositionDNA['historyProfile'] = mutationHint === 'age-structure' ? 'ruined' : mutationHint === 'restore-structure' ? 'repaired' : textHas(semantic, ['abandoned', 'erosion', 'fading', 'collapse']) ? random.pick(['weathered', 'ruined', 'buried'] as const) : random.pick(['preserved', 'young', 'weathered', 'repaired'] as const);
  const atmosphere: CompositionDNA['atmosphericProfile'] = textHas(semantic, ['signal', 'static', 'noise']) ? 'static' : textHas(semantic, ['water', 'ocean', 'rain', 'flood']) ? 'rain' : textHas(semantic, ['fungus', 'spore']) ? 'spores' : textHas(semantic, ['star', 'observatory', 'night']) ? 'stars' : random.pick(['clear', 'dust', 'sediment', 'sparks'] as const);
  const material = materialProfile(random, semantic, primary);
  const presetWorlds: Record<string, string> = { monumental: 'vertical sanctuary', architectural: 'stepped institutional city', organic: 'rootbound living monument', signal: 'signal settlement', computational: 'modular machine-city', cartographic: 'route-bound archive', atlas: 'constellation of settlements', mythic: 'ritual threshold', recursive: 'nested observatory', sparse: 'distant ruin', dense: 'compressed archive', glitch: 'fractured palimpsest' };
  const worldArchetype = presetWorlds[presetId] ?? random.pick(WORLD_ARCHETYPES);
  const structureGlyphs = primary === 'organic' || primary === 'botanical' ? ['/', '\\', '(', ')', '~', '|'] : primary === 'signal' || primary === 'computational' ? ['+', '-', '=', '|', '[', ']', '#'] : ['/', '\\', '|', '_', '-', '=', '[', ']', '#'];
  return {
    worldArchetype,
    primaryGrammar: primary,
    secondaryGrammars: secondary,
    dominantOrientation: orientation,
    symmetryMode: symmetry,
    hierarchyProfile: { macroCount: 1 + random.int(0, 1), mesoCount: 4 + random.int(0, 4), motifCount: 12 + random.int(0, 12), microCount: 5 + random.int(0, 10), residue: 0.18 + random.range(0, 0.22) },
    densityProfile: { structure: Math.min(0.9, controls.density * 0.78 + 0.18), motif: Math.min(0.9, controls.motifRepetition * 0.72 + 0.18), atmosphere: Math.min(0.45, controls.negativeSpaceRatio * 0.55), void: Math.min(0.85, controls.negativeSpaceRatio + 0.12) },
    scaleProfile: { macro: 1, meso: 0.72 + controls.scaleContrast * 0.22, motif: 0.36 + controls.scaleContrast * 0.25, micro: 0.16 + controls.scaleContrast * 0.18, residue: 0.08 },
    materialProfile: material,
    motifFamilies: motifFamilies(primary, secondary, occupation),
    occupationMode: occupation,
    historyProfile: history,
    atmosphericProfile: atmosphere,
    recursiveProfile: { eligible: controls.recursionDepth > 0, depth: controls.recursionDepth, chance: Math.min(0.9, 0.2 + controls.scaleContrast * 0.45) },
    dialect: { structural: structureGlyphs, density: primary === 'signal' ? ['.', ':', '#', '+'] : ['.', ':', '*', '#', '%'], ornament: controls.wordlessMode ? ['+', '^', '*', '·'] : primary === 'ritual' ? ['o', '^', 'v', '✦'] : ['+', 'o', '*', 'x'], atmosphere: ['.', ':', "'", '`', '*'], inhabitant: controls.wordlessMode ? ['·', '+', '|', '/'] : ['o', 'v', '^', 'i'] },
  };
}
