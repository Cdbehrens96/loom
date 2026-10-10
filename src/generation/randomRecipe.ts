import type { GenerateInput, GenerationControls, TopologyFamily } from '../domain/types';
import { PRESETS } from './presets';
import { SeededRandom, randomSeed } from '../utils/seededRandom';

const SUBJECTS = [
  'a garden growing around a mathematical error', 'an archive slowly becoming weather',
  'a city remembering the sea', 'signals arriving from an abandoned observatory',
  'a machine learning the shape of silence', 'roots moving through a buried library',
  'a river carrying the memory of a ruined monument', 'a map drawn by migrating birds',
  'a cathedral of small unfinished repairs', 'the tide returning to an empty station',
  'a constellation emerging from broken instructions', 'a forest listening to an underground engine',
];
const TOPOLOGIES: TopologyFamily[] = ['classic-grid', 'mosaic', 'dominant-field', 'nested', 'broken-grid', 'columnar', 'horizontal-score', 'atlas', 'palimpsest'];

/** Every control is sampled; related controls share a coherent density/space regime. */
export function randomRecipe(seed = randomSeed()): GenerateInput {
  const random = new SeededRandom(`${seed}:recipe`);
  const preset = random.pick(PRESETS);
  const sparse = preset.id === 'sparse' || preset.id === 'poetic';
  const dense = preset.id === 'dense' || preset.id === 'computational';
  const depth = random.int(0, preset.id === 'recursive' ? 3 : 2);
  const wordless = random.bool(0.5);
  const width = random.int(58, 108);
  const height = random.int(24, 46);
  const around = (value: number, spread = 0.24) => Math.max(0, Math.min(1, random.range(value - spread, value + spread)));
  const controls: GenerationControls = {
    canvasWidth: width, canvasHeight: height,
    regionSizeVariance: around(preset.controls.regionSizeVariance),
    negativeSpaceRatio: random.range(sparse ? 0.32 : 0.1, sparse ? 0.54 : dense ? 0.22 : 0.38),
    density: random.range(sparse ? 0.22 : dense ? 0.65 : 0.38, sparse ? 0.46 : dense ? 0.88 : 0.76),
    textDensity: random.range(0.18, 0.62), textCompression: random.range(0.3, 0.88),
    recursionDepth: depth, scaleContrast: random.range(0.45, 0.98), asymmetry: random.range(0.2, 0.95),
    borderFrequency: around(preset.controls.borderFrequency), titleFrequency: wordless ? 0 : random.range(0.15, 0.85),
    glyphPaletteSize: random.int(5, 16), schoolBlending: random.range(0.12, 0.7),
    disruptionIntensity: around(preset.controls.disruptionIntensity, 0.18), motifRepetition: random.range(0.3, 0.9),
    connectorFrequency: around(preset.controls.connectorFrequency), macroGlyphFrequency: around(preset.controls.macroGlyphFrequency),
    emojiMode: random.bool(0.06), wordlessMode: wordless,
    maxNodeCount: random.int(Math.max(220, Math.round(width * height / 12)), Math.min(640, Math.round(width * height / 8) + 220)),
  };
  return { seed, subject: random.pick(SUBJECTS), presetId: preset.id, controls,
    topologyFamily: random.bool(0.65) ? preset.topology : random.pick(TOPOLOGIES) };
}
