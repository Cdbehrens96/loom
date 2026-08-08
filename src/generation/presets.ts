import type { GenerationControls, TopologyFamily, VisualSchool } from '../domain/types';

export type PresetId =
  | 'classic'
  | 'dense'
  | 'sparse'
  | 'recursive'
  | 'monumental'
  | 'micro'
  | 'architectural'
  | 'organic'
  | 'signal'
  | 'cartographic'
  | 'computational'
  | 'glitch'
  | 'mythic'
  | 'poetic'
  | 'atlas'
  | 'broken-grid';

export type PresetDefinition = {
  id: PresetId;
  label: string;
  description: string;
  topology: TopologyFamily;
  schools: VisualSchool[];
  controls: GenerationControls;
};

const baseline: GenerationControls = {
  canvasWidth: 78,
  canvasHeight: 31,
  regionSizeVariance: 0.62,
  negativeSpaceRatio: 0.18,
  density: 0.58,
  textDensity: 0.44,
  textCompression: 0.58,
  recursionDepth: 1,
  scaleContrast: 0.7,
  asymmetry: 0.72,
  borderFrequency: 0.45,
  titleFrequency: 0.7,
  glyphPaletteSize: 10,
  schoolBlending: 0.35,
  disruptionIntensity: 0.42,
  motifRepetition: 0.58,
  connectorFrequency: 0.52,
  macroGlyphFrequency: 0.3,
  emojiMode: false,
  wordlessMode: false,
  maxNodeCount: 420,
};

function makePreset(id: PresetId, label: string, description: string, topology: TopologyFamily, schools: VisualSchool[], overrides: Partial<GenerationControls>): PresetDefinition {
  return { id, label, description, topology, schools, controls: { ...baseline, ...overrides } };
}

export const PRESETS: PresetDefinition[] = [
  makePreset('classic', 'Classic', 'Compact, disciplined, and close to the first Quilt grammar.', 'classic-grid', ['architectural', 'poetic', 'minimalist'], { canvasWidth: 72, canvasHeight: 27, density: 0.52, negativeSpaceRatio: 0.2, borderFrequency: 0.72, titleFrequency: 0.85, macroGlyphFrequency: 0.12 }),
  makePreset('dense', 'Dense', 'Information compression where rhythm carries more than labels.', 'mosaic', ['architectural', 'computational', 'cartographic'], { canvasWidth: 88, canvasHeight: 34, density: 0.86, textDensity: 0.58, negativeSpaceRatio: 0.08, borderFrequency: 0.8, glyphPaletteSize: 14, maxNodeCount: 560 }),
  makePreset('sparse', 'Sparse', 'A few marks, deliberate silence, and strong relationships.', 'dominant-field', ['minimalist', 'monastic', 'poetic'], { canvasWidth: 68, canvasHeight: 25, density: 0.24, textDensity: 0.24, negativeSpaceRatio: 0.48, recursionDepth: 0, borderFrequency: 0.28, glyphPaletteSize: 6, macroGlyphFrequency: 0.18 }),
  makePreset('recursive', 'Recursive', 'Nested fields remain readable at every textual scale.', 'nested', ['computational', 'mythic', 'dream-logic'], { canvasWidth: 84, canvasHeight: 35, density: 0.64, recursionDepth: 3, negativeSpaceRatio: 0.25, macroGlyphFrequency: 0.52, connectorFrequency: 0.72 }),
  makePreset('monumental', 'Monumental', 'One large panel bears the weight of the composition.', 'dominant-field', ['brutalist', 'architectural', 'geological'], { canvasWidth: 86, canvasHeight: 34, density: 0.7, textDensity: 0.33, scaleContrast: 0.96, macroGlyphFrequency: 0.86, negativeSpaceRatio: 0.22, borderFrequency: 0.75 }),
  makePreset('micro', 'Micro', 'Small, precise studies that reward a close reading.', 'atlas', ['computational', 'organic', 'minimalist'], { canvasWidth: 58, canvasHeight: 21, density: 0.64, textDensity: 0.35, recursionDepth: 1, macroGlyphFrequency: 0.18, glyphPaletteSize: 8 }),
  makePreset('architectural', 'Architectural', 'Shared walls, corridors, scaffolds, and institutional rhythm.', 'classic-grid', ['architectural', 'brutalist', 'computational'], { borderFrequency: 0.95, density: 0.7, textDensity: 0.32, regionSizeVariance: 0.4, macroGlyphFrequency: 0.16 }),
  makePreset('organic', 'Organic', 'Uneven repetition grows across aligned textual strata.', 'mosaic', ['organic', 'botanical', 'noise-ecology'], { density: 0.66, textDensity: 0.28, borderFrequency: 0.38, macroGlyphFrequency: 0.38, disruptionIntensity: 0.55 }),
  makePreset('signal', 'Signal', 'Pulses, carriers, interference, and semantic bridges.', 'horizontal-score', ['signalist', 'computational', 'glitch'], { density: 0.62, textDensity: 0.42, connectorFrequency: 0.9, borderFrequency: 0.5, macroGlyphFrequency: 0.24 }),
  makePreset('cartographic', 'Cartographic', 'Territories, routes, landmarks, and conceptual geography.', 'atlas', ['cartographic', 'geological', 'poetic'], { canvasWidth: 92, canvasHeight: 35, density: 0.5, textDensity: 0.48, connectorFrequency: 0.86, borderFrequency: 0.65, macroGlyphFrequency: 0.22 }),
  makePreset('computational', 'Computational', 'State transitions, recurrence, and a visible grammar.', 'classic-grid', ['computational', 'architectural', 'signalist'], { density: 0.72, textDensity: 0.5, recursionDepth: 2, motifRepetition: 0.84, borderFrequency: 0.82, macroGlyphFrequency: 0.28 }),
  makePreset('glitch', 'Glitch', 'Controlled corruption inside a still-legible textual system.', 'broken-grid', ['glitch', 'signalist', 'expressionist'], { density: 0.68, textDensity: 0.36, disruptionIntensity: 0.88, asymmetry: 0.92, borderFrequency: 0.62, macroGlyphFrequency: 0.32 }),
  makePreset('mythic', 'Mythic', 'Thresholds, cycles, and symbolic centers without mystic clutter.', 'nested', ['mythic', 'ritual', 'astronomical'], { density: 0.52, textDensity: 0.34, recursionDepth: 1, motifRepetition: 0.84, macroGlyphFrequency: 0.62, borderFrequency: 0.58 }),
  makePreset('poetic', 'Poetic', 'Fragments, soft borders, and a compressed thesis.', 'horizontal-score', ['poetic', 'minimalist', 'dream-logic'], { canvasWidth: 82, canvasHeight: 24, density: 0.34, textDensity: 0.56, negativeSpaceRatio: 0.4, borderFrequency: 0.25, titleFrequency: 0.55, macroGlyphFrequency: 0.14 }),
  makePreset('atlas', 'Atlas', 'Many small related fields orbit a few anchors.', 'atlas', ['cartographic', 'computational', 'organic'], { canvasWidth: 94, canvasHeight: 38, density: 0.65, textDensity: 0.3, borderFrequency: 0.62, connectorFrequency: 0.78, macroGlyphFrequency: 0.24 }),
  makePreset('broken-grid', 'Broken Grid', 'Aligned structure interrupted by absence and border rupture.', 'broken-grid', ['architectural', 'glitch', 'poetic'], { density: 0.56, textDensity: 0.36, negativeSpaceRatio: 0.32, borderFrequency: 0.62, disruptionIntensity: 0.7, macroGlyphFrequency: 0.3 }),
];

export function getPreset(id: string | undefined): PresetDefinition {
  return PRESETS.find((preset) => preset.id === id) ?? PRESETS[0];
}

export function resolveControls(preset: PresetDefinition, overrides: Partial<GenerationControls> = {}): GenerationControls {
  return { ...preset.controls, ...overrides, canvasWidth: Math.max(36, Math.min(120, overrides.canvasWidth ?? preset.controls.canvasWidth)), canvasHeight: Math.max(16, Math.min(60, overrides.canvasHeight ?? preset.controls.canvasHeight)), maxNodeCount: Math.max(80, Math.min(900, overrides.maxNodeCount ?? preset.controls.maxNodeCount)) };
}
