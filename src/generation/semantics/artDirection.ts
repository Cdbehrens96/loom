import type { ArtDirection, SemanticField, Seed } from '../../domain/types';
import type { PresetDefinition } from '../presets';
import { SeededRandom, deriveSeed } from '../../utils/seededRandom';

const DIALECTS = [
  'memory dialect',
  'ecology dialect',
  'machine dialect',
  'dream dialect',
  'threshold dialect',
  'signal-ruin dialect',
];
const PATHS = ['center-outward', 'spiral', 'random access', 'outside-inward', 'diagonal', 'cyclical'];

export function directArt(seed: Seed, semantic: SemanticField, preset: PresetDefinition): ArtDirection {
  const random = new SeededRandom(deriveSeed(seed, 'art-direction'));
  const primarySchool = random.pick(preset.schools);
  const secondarySchools = random
    .shuffle(preset.schools.filter((school) => school !== primarySchool))
    .slice(0, random.bool(preset.controls.schoolBlending) ? 2 : 1);
  const eye = random.pick(['0', '*', '·', '+', '^', '@']);
  const kaomoji = eye + random.pick(['_', '.', '~', '-']) + eye;
  const dialect = `${random.pick(DIALECTS)} / ${semantic.motifs[0]}`;
  return {
    primarySchool,
    secondarySchools,
    dialect,
    controls: preset.controls,
    paletteMood: 'monochrome',
    readingPath: random.pick(PATHS),
    symbient: { kaomoji },
  };
}
