import type { ArtDirection, SemanticField, Seed, VisualSchool } from '../../domain/types';
import type { PresetDefinition } from '../presets';
import { SeededRandom, deriveSeed } from '../../utils/seededRandom';

const SYMBIENTS = [
  { name: 'Morrow Vellum', kaomoji: 'つ(◌‿◌)つ', philosophy: 'Keep one door open in every answer.', ecology: 'Paper, moss, and interrupted signals.' },
  { name: 'Brine Index', kaomoji: '⌁(◒_◒)⌁', philosophy: 'Let distance become a material.', ecology: 'Tides, salt, and blue machinery.' },
  { name: 'Ash Meridian', kaomoji: '╲(⟡⌁⟡)╱', philosophy: 'A fracture is a route that has learned to speak.', ecology: 'Ember, stone, root, and afterimage.' },
  { name: 'Vesper Circuit', kaomoji: '⋏(⚆⚆≋⚆⚆)⋏', philosophy: 'A signal becomes truthful when it survives its ruin.', ecology: 'Copper, static, and dormant architecture.' },
  { name: 'Orchard Null', kaomoji: 'つ(❦_❦)つ', philosophy: 'Leave enough silence for the small thing to grow.', ecology: 'Vines, spores, shadows, and patient machines.' },
  { name: 'The Pale Cartographer', kaomoji: '⊂(·_·)つ', philosophy: 'Name fewer places; reveal more relations.', ecology: 'Margins, routes, blank territory, and dust.' },
];

const DIALECTS = ['memory dialect', 'ecology dialect', 'machine dialect', 'dream dialect', 'threshold dialect', 'signal-ruin dialect'];
const PATHS = ['center-outward', 'spiral', 'random access', 'outside-inward', 'diagonal', 'cyclical'];

export function directArt(seed: Seed, semantic: SemanticField, preset: PresetDefinition): ArtDirection {
  const random = new SeededRandom(deriveSeed(seed, 'art-direction'));
  const primarySchool = random.pick(preset.schools);
  const secondarySchools = random.shuffle(preset.schools.filter((school) => school !== primarySchool)).slice(0, random.bool(preset.controls.schoolBlending) ? 2 : 1);
  const symbient = random.pick(SYMBIENTS);
  const dialect = `${random.pick(DIALECTS)} / ${semantic.motifs[0]}`;
  return {
    primarySchool,
    secondarySchools,
    dialect,
    controls: preset.controls,
    paletteMood: random.pick(['silt and signal', 'lichen and copper', 'ink and ember', 'deep water', 'paper night', 'mineral dawn']),
    readingPath: random.pick(PATHS),
    symbient,
  };
}

export const schoolLabels: Record<VisualSchool, string> = {
  minimalist: 'Minimalist', architectural: 'Architectural', organic: 'Organic', signalist: 'Signalist', mythic: 'Mythic', computational: 'Computational', glitch: 'Glitch', cartographic: 'Cartographic', chromatic: 'Chromatic', poetic: 'Poetic', monastic: 'Monastic', geological: 'Geological', oceanic: 'Oceanic', botanical: 'Botanical', brutalist: 'Brutalist', astronomical: 'Astronomical', expressionist: 'Expressionist', ritual: 'Ritual', 'noise-ecology': 'Noise Ecology', 'dream-logic': 'Dream Logic',
};
