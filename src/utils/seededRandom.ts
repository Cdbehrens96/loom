/** A tiny deterministic PRNG used by every generation and mutation stage. */
export class SeededRandom {
  private state: number;

  public constructor(public readonly seed: string) {
    this.state = hashSeed(seed) || 0x6d2b79f5;
  }

  public next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  public int(min: number, maxInclusive: number): number {
    return Math.floor(this.range(min, maxInclusive + 1));
  }

  public bool(probability = 0.5): boolean {
    return this.next() < probability;
  }

  public pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('Cannot pick from an empty collection');
    return items[this.int(0, items.length - 1)];
  }

  public shuffle<T>(items: readonly T[]): T[] {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index -= 1) {
      const other = this.int(0, index);
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }

  public fork(label: string): SeededRandom {
    return new SeededRandom(deriveSeed(this.seed, label));
  }
}

export function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function deriveSeed(parentSeed: string, label: string): string {
  return `${parentSeed}::${label}::${hashSeed(`${parentSeed}|${label}`).toString(16)}`;
}

export function stableId(seed: string, kind: string, index = 0): string {
  return `${kind}-${hashSeed(`${seed}:${kind}:${index}`).toString(16)}`;
}

export function randomSeed(): string {
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const values = new Uint32Array(2);
    globalThis.crypto.getRandomValues(values);
    return `${values[0].toString(36)}-${values[1].toString(36)}`;
  }
  return `manual-${Date.now().toString(36)}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function weightedPick<T>(random: SeededRandom, values: readonly { value: T; weight: number }[]): T {
  const total = values.reduce((sum, entry) => sum + Math.max(0, entry.weight), 0);
  if (total <= 0) return values[0].value;
  let cursor = random.range(0, total);
  for (const entry of values) {
    cursor -= Math.max(0, entry.weight);
    if (cursor <= 0) return entry.value;
  }
  return values[values.length - 1].value;
}
