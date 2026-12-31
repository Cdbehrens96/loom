import { QUILT_SIZE } from '../domain/format';
import type { GenerateInput, GenerationControls, TopologyFamily } from '../domain/types';
import { PRESETS } from './presets';
import { SeededRandom, randomSeed } from '../utils/seededRandom';

const SUBJECTS = [
  'machine garden',
  'weather archive',
  'ocean city',
  'signal observatory',
  'sleeping machine',
  'buried roots',
  'river ruins',
  'bird migration',
  'cathedral',
  'tide station',
  'constellation',
  'forest engine',
];
const TOPOLOGIES: TopologyFamily[] = [
  'classic-grid',
  'mosaic',
  'dominant-field',
  'nested',
  'broken-grid',
  'columnar',
  'horizontal-score',
  'atlas',
  'palimpsest',
];

/** Related controls share a coherent density/space regime. */
export function randomRecipe(seed = randomSeed()): GenerateInput {
  const random = new SeededRandom(`${seed}:recipe`);
  const preset = random.pick(PRESETS);
  const sparse = preset.id === 'sparse' || preset.id === 'poetic';
  const dense = preset.id === 'dense' || preset.id === 'computational';
  const depth = random.int(0, preset.id === 'recursive' ? 3 : 2);
  const wordless = !random.bool(0.01);
  const around = (value: number, spread = 0.24) =>
    Math.max(0, Math.min(1, random.range(value - spread, value + spread)));
  const controls: GenerationControls = {
    ...QUILT_SIZE,
    regionSizeVariance: around(preset.controls.regionSizeVariance),
    negativeSpaceRatio: random.range(sparse ? 0.32 : 0.1, sparse ? 0.54 : dense ? 0.22 : 0.38),
    density: random.range(sparse ? 0.22 : dense ? 0.65 : 0.38, sparse ? 0.46 : dense ? 0.88 : 0.76),
    textDensity: random.range(0.18, 0.62),
    textCompression: random.range(0.3, 0.88),
    recursionDepth: depth,
    scaleContrast: random.range(0.45, 0.98),
    asymmetry: random.range(0.2, 0.95),
    borderFrequency: around(preset.controls.borderFrequency),
    titleFrequency: 0,
    glyphPaletteSize: random.int(5, 16),
    schoolBlending: random.range(0.12, 0.7),
    disruptionIntensity: around(preset.controls.disruptionIntensity, 0.18),
    motifRepetition: random.range(0.3, 0.9),
    connectorFrequency: around(preset.controls.connectorFrequency),
    macroGlyphFrequency: around(preset.controls.macroGlyphFrequency),
    emojiMode: false,
    wordlessMode: wordless,
    maxNodeCount: random.int(220, 640),
  };
  return {
    seed,
    subject: random.pick(SUBJECTS),
    presetId: preset.id,
    controls,
    topologyFamily: random.bool(0.65) ? preset.topology : random.pick(TOPOLOGIES),
  };
}
