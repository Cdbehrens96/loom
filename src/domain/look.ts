import { hashSeed, type SeededRandom } from '../utils/seededRandom';

/** How the characters are drawn. Like Invert, this never changes the artwork's text. */
export type Look = {
  /** Size of each character within its cell. The grid stays put, so this sets the spacing. */
  scale: number;
  width: number;
  height: number;
  /** Follows font weights, where 400 is the font as designed. */
  weight: number;
  /** Largest offset, as a percentage of the plate. */
  noiseStrength: number;
  /** Size of the noise's features, as a percentage of the plate. */
  noiseScale: number;
};

export const DEFAULT_LOOK: Look = {
  scale: 1,
  width: 1,
  height: 1,
  weight: 400,
  noiseStrength: 0,
  noiseScale: 25,
};

export const LOOK_RANGES: Record<keyof Look, { min: number; max: number; step: number }> = {
  scale: { min: 0.25, max: 3, step: 0.05 },
  width: { min: 0.25, max: 10, step: 0.05 },
  height: { min: 0.25, max: 10, step: 0.05 },
  weight: { min: 100, max: 900, step: 25 },
  noiseStrength: { min: 0, max: 25, step: 0.25 },
  noiseScale: { min: 1, max: 100, step: 1 },
};

/** Settings that change with every new quilt, unless switched off. */
export const RANDOM_KEYS = [
  'scale',
  'width',
  'height',
  'weight',
  'noiseStrength',
  'noiseScale',
  'symbolCount',
  'inkDensity',
] as const;
export type RandomKey = (typeof RANDOM_KEYS)[number];
export type Randomized = Record<RandomKey, boolean>;

export function parseRandomized(value: unknown): Randomized {
  const stored = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  return Object.fromEntries(RANDOM_KEYS.map((key) => [key, stored[key] !== false])) as Randomized;
}

/** New settings for a new quilt. Extremes are possible but rare, so that most pictures survive. */
export function randomLook(current: Look, randomized: Randomized, random: SeededRandom): Look {
  // From -1 to 1, most often near 0.
  const swing = () => random.next() + random.next() - 1;
  const stretch = (key: 'scale' | 'width' | 'height') => {
    const t = swing();
    return t < 0 ? LOOK_RANGES[key].min ** -t : LOOK_RANGES[key].max ** t;
  };
  const weight = swing();
  const fresh: Look = {
    scale: stretch('scale'),
    width: stretch('width'),
    height: stretch('height'),
    weight: 400 + weight * (weight < 0 ? 300 : 500),
    noiseStrength: LOOK_RANGES.noiseStrength.max * random.next() ** 3,
    noiseScale: LOOK_RANGES.noiseScale.max ** random.next(),
  };
  // Balance the scale against the stretch, so characters neither vanish nor merge into a blob.
  const stretched =
    (randomized.width ? fresh.width : current.width) * (randomized.height ? fresh.height : current.height);
  const area = Math.max(0.4, Math.min(7, fresh.scale ** 2 * stretched));
  fresh.scale = Math.max(
    LOOK_RANGES.scale.min,
    Math.min(LOOK_RANGES.scale.max, Math.sqrt(area / stretched)),
  );
  const look = { ...current };
  for (const key of Object.keys(fresh) as (keyof Look)[]) {
    const { step } = LOOK_RANGES[key];
    if (randomized[key]) look[key] = Number((Math.round(fresh[key] / step) * step).toFixed(2));
  }
  return look;
}

/** Accept stored settings, falling back to the default for anything unusable. */
export function parseLook(value: unknown): Look {
  const stored = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const look = { ...DEFAULT_LOOK };
  for (const key of Object.keys(look) as (keyof Look)[]) {
    const setting = stored[key];
    if (typeof setting !== 'number' || !Number.isFinite(setting)) continue;
    look[key] = Math.min(LOOK_RANGES[key].max, Math.max(LOOK_RANGES[key].min, setting));
  }
  return look;
}

/** Outline that thickens a character, or, when negative, is cut from its edges. In ems. */
export function strokeFor(weight: number) {
  const offset = weight - DEFAULT_LOOK.weight;
  return offset > 0 ? (offset / 500) * 0.14 : (offset / 300) * 0.055;
}

/** Smooth gradient noise from -1 to 1. The same seed always gives the same field. */
export function noiseField(seed: string) {
  const base = hashSeed(seed);
  function slope(ix: number, iy: number, dx: number, dy: number) {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ base;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = Math.imul(h ^ (h >>> 16), 2246822519);
    const angle = (((h ^ (h >>> 13)) >>> 0) / 4294967296) * Math.PI * 2;
    return Math.cos(angle) * dx + Math.sin(angle) * dy;
  }
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x: number, y: number) => {
    const ix = Math.floor(x),
      iy = Math.floor(y);
    const dx = x - ix,
      dy = y - iy;
    const u = fade(dx),
      v = fade(dy);
    const top = slope(ix, iy, dx, dy) * (1 - u) + slope(ix + 1, iy, dx - 1, dy) * u;
    const bottom = slope(ix, iy + 1, dx, dy - 1) * (1 - u) + slope(ix + 1, iy + 1, dx - 1, dy - 1) * u;
    return Math.max(-1, Math.min(1, (top * (1 - v) + bottom * v) * Math.SQRT2));
  };
}
