import type { CompositionDNA, CompositionGenome, CompositionGrammar, CompositionMaterial, ProceduralNode, Seed, TextCellBounds } from '../../domain/types';
import { clamp, deriveSeed, SeededRandom } from '../../utils/seededRandom';

export type ProgramContext = { width: number; height: number; seed: Seed; genome: CompositionGenome; grammar: CompositionGrammar; material: CompositionMaterial };

function fit(x: number, y: number, width: number, height: number, canvasWidth: number, canvasHeight: number): TextCellBounds {
  const safeWidth = clamp(Math.round(width), 1, Math.max(1, canvasWidth - 1));
  const safeHeight = clamp(Math.round(height), 1, Math.max(1, canvasHeight - 2));
  return { x: clamp(Math.round(x), 0, Math.max(0, canvasWidth - safeWidth)), y: clamp(Math.round(y), 1, Math.max(1, canvasHeight - safeHeight - 1)), width: safeWidth, height: safeHeight };
}

function inset(bounds: TextCellBounds, amount: number): TextCellBounds {
  return { x: bounds.x + amount, y: bounds.y + amount, width: Math.max(1, bounds.width - amount * 2), height: Math.max(1, bounds.height - amount * 2) };
}

function massCount(random: SeededRandom, genome: CompositionGenome): number {
  if (genome.silhouette === 'field-monuments' || genome.silhouette === 'archipelago' || genome.silhouette === 'radial-colony') return random.bool(0.18) ? random.int(8, 12) : random.int(3, 7);
  if (genome.fragmentation > 0.72) return random.int(4, 8);
  if (genome.aggregation > 0.75) return random.int(1, 3);
  return random.int(2, 5);
}

export function generateSilhouette(context: ProgramContext): TextCellBounds[] {
  const random = new SeededRandom(deriveSeed(context.seed, `silhouette:${context.genome.silhouette}`));
  const width = context.width; const height = context.height;
  const count = massCount(random, context.genome);
  const marginX = Math.max(1, Math.floor(width * 0.035));
  const usableWidth = Math.max(8, width - marginX * 2);
  const usableHeight = Math.max(8, height - 4);
  const bounds: TextCellBounds[] = [];
  const add = (x: number, y: number, w: number, h: number) => bounds.push(fit(x, y, w, h, width, height));
  const jitter = (value: number, amount: number) => value + Math.round(random.range(-amount, amount));
  switch (context.genome.silhouette) {
    case 'central-monument': case 'tapering-tower': case 'inverted-tower': case 'nested-enclosure': case 'cavity':
      add(width * random.range(0.32, 0.48), 2, usableWidth * random.range(0.38, 0.64), usableHeight * random.range(0.66, 0.94));
      if (count > 1) { add(marginX, height * 0.46, usableWidth * 0.22, usableHeight * 0.42); add(width * 0.73, height * 0.25, usableWidth * 0.2, usableHeight * 0.58); }
      break;
    case 'stepped-pyramid': case 'mountain': case 'layered-terrace':
      for (let index = 0; index < count; index += 1) { const fraction = (index + 1) / count; add(width * (0.08 + (1 - fraction) * 0.22), height * (0.16 + index * 0.075), usableWidth * (0.84 - index * usableWidth / Math.max(1, count) * 0.16), Math.max(3, usableHeight * (0.2 + fraction * 0.14))); }
      break;
    case 'horizontal-megastructure': case 'valley': case 'corridor-network':
      add(marginX, height * random.range(0.22, 0.42), usableWidth * random.range(0.7, 0.96), usableHeight * random.range(0.26, 0.5));
      for (let index = 1; index < count; index += 1) add(marginX + usableWidth * (index / count) + jitter(0, 2), height * random.range(0.12, 0.64), usableWidth * random.range(0.12, 0.28), usableHeight * random.range(0.2, 0.62));
      break;
    case 'twin-masses': case 'counterweights':
      add(marginX, height * random.range(0.18, 0.42), usableWidth * random.range(0.24, 0.38), usableHeight * random.range(0.45, 0.76));
      add(width - marginX - usableWidth * random.range(0.24, 0.38), height * random.range(0.22, 0.5), usableWidth * random.range(0.24, 0.38), usableHeight * random.range(0.36, 0.7));
      for (let index = 2; index < count; index += 1) add(width * random.range(0.3, 0.63), height * random.range(0.16, 0.72), usableWidth * random.range(0.08, 0.2), usableHeight * random.range(0.12, 0.3));
      break;
    case 'branching-canopy': case 'descending-roots': case 'spine-attachments':
      add(width * random.range(0.38, 0.48), height * random.range(0.18, 0.35), usableWidth * random.range(0.12, 0.24), usableHeight * random.range(0.48, 0.78));
      for (let index = 1; index < count; index += 1) { const side = index % 2 ? -1 : 1; add(width * (side < 0 ? random.range(0.08, 0.38) : random.range(0.54, 0.78)), height * random.range(0.1, 0.68), usableWidth * random.range(0.14, 0.34), usableHeight * random.range(0.16, 0.42)); }
      break;
    case 'ring-enclosure': case 'radial-colony':
      add(width * 0.3, height * 0.16, usableWidth * 0.42, usableHeight * 0.68);
      for (let index = 1; index < count; index += 1) { const angle = (index / Math.max(1, count - 1)) * Math.PI * 2 + random.range(-0.35, 0.35); const radiusX = usableWidth * 0.32; const radiusY = usableHeight * 0.28; add(width * 0.5 + Math.cos(angle) * radiusX - usableWidth * 0.08, height * 0.5 + Math.sin(angle) * radiusY - usableHeight * 0.1, usableWidth * random.range(0.1, 0.22), usableHeight * random.range(0.12, 0.28)); }
      break;
    case 'hanging-mass': case 'cascade': case 'diagonal-ascent':
      for (let index = 0; index < count; index += 1) { const progress = index / Math.max(1, count - 1); add(width * (0.08 + progress * 0.7) + jitter(0, 3), height * (0.12 + (1 - progress) * 0.58) + jitter(0, 2), usableWidth * random.range(0.12, 0.28), usableHeight * random.range(0.16, 0.4)); }
      break;
    case 'fragmented-ruin': case 'archipelago': case 'clustered-settlement': case 'field-monuments': default:
      for (let index = 0; index < count; index += 1) add(width * random.range(0.03, 0.8), height * random.range(0.08, 0.7), usableWidth * random.range(0.1, 0.32), usableHeight * random.range(0.16, 0.52));
      break;
  }
  const unique = bounds.filter((bound, index) => index === 0 || !bounds.slice(0, index).some((other) => Math.abs(other.x - bound.x) < 2 && Math.abs(other.y - bound.y) < 2));
  return unique.slice(0, Math.max(1, count));
}

export function generateVoids(context: ProgramContext, masses: TextCellBounds[]): TextCellBounds[] {
  const random = new SeededRandom(deriveSeed(context.seed, `void:${context.genome.voidSystem}`));
  const width = context.width; const height = context.height;
  const add = (x: number, y: number, w: number, h: number) => fit(x, y, w, h, width, height);
  const largest = masses.slice().sort((a, b) => b.width * b.height - a.width * a.height)[0] ?? { x: width * 0.25, y: 4, width: width * 0.5, height: height * 0.7 };
  switch (context.genome.voidSystem) {
    case 'central-chamber': case 'nested-cavity': return [add(largest.x + largest.width * 0.2, largest.y + largest.height * 0.2, largest.width * 0.58, largest.height * 0.52)];
    case 'vertical-chasm': return [add(width * random.range(0.32, 0.58), 1, Math.max(2, width * random.range(0.035, 0.1)), height - 3)];
    case 'horizontal-corridor': case 'tunnel': return [add(1, height * random.range(0.34, 0.6), width - 2, Math.max(2, height * random.range(0.06, 0.14)))];
    case 'halo': return [add(width * 0.16, height * 0.12, width * 0.68, height * 0.68)];
    case 'courtyard': case 'moat': return [add(width * 0.25, height * 0.28, width * 0.48, height * 0.36)];
    case 'multiple-apertures': return Array.from({ length: random.int(2, 5) }, (_, index) => add(width * random.range(0.08, 0.76), height * random.range(0.12, 0.76), width * random.range(0.04, 0.15), height * random.range(0.08, 0.24)));
    case 'wedge': case 'irregular-fracture': case 'negative-silhouette': return [add(random.range(0, width * 0.55), random.range(1, height * 0.55), width * random.range(0.16, 0.42), height * random.range(0.2, 0.62))];
    case 'breathing-band': case 'outside-sky': default: return random.bool(0.42) ? [add(1, 1, width - 2, Math.max(2, height * random.range(0.08, 0.18)))] : [];
  }
}

export function subdivideMass(bounds: TextCellBounds, genome: CompositionGenome, seed: Seed): Array<{ bounds: TextCellBounds; tags: string[] }> {
  const random = new SeededRandom(deriveSeed(seed, `subdivision:${genome.subdivision}`));
  const result: Array<{ bounds: TextCellBounds; tags: string[] }> = [];
  const add = (x: number, y: number, width: number, height: number, tags: string[]) => { const child = inset({ x, y, width, height }, 0); if (child.width >= 2 && child.height >= 2) result.push({ bounds: child, tags }); };
  const bands = Math.max(2, Math.min(8, Math.floor(bounds.height / 3)));
  switch (genome.subdivision) {
    case 'floors': case 'strata': case 'shelves': case 'terraces':
      for (let index = 0; index < bands; index += 1) { const width = genome.subdivision === 'terraces' ? bounds.width - Math.floor(index * bounds.width / (bands * 2)) : bounds.width; add(bounds.x + Math.floor((bounds.width - width) / 2), bounds.y + index * Math.floor(bounds.height / bands), width, Math.max(2, Math.floor(bounds.height / bands)), [genome.subdivision, `rhythm:${index}`]); }
      break;
    case 'columns': case 'ribs': case 'bays': case 'conduits':
      for (let index = 0; index < Math.max(2, Math.min(8, Math.floor(bounds.width / 4))); index += 1) { const x = bounds.x + Math.floor(index * bounds.width / Math.max(2, Math.floor(bounds.width / 4))); add(x, bounds.y, Math.max(2, Math.floor(bounds.width / Math.max(2, Math.floor(bounds.width / 4)))), bounds.height, [genome.subdivision, `rhythm:${index}`]); }
      break;
    case 'chambers': case 'cellular-partitions': case 'nested-boxes':
      { const columns = random.int(2, 3); const rows = random.int(2, 4); for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) add(bounds.x + Math.floor(column * bounds.width / columns), bounds.y + Math.floor(row * bounds.height / rows), Math.ceil(bounds.width / columns), Math.ceil(bounds.height / rows), [genome.subdivision, `cell:${row}-${column}`]); }
      break;
    case 'branching-limbs': case 'hanging-pods': case 'platforms':
      add(bounds.x + Math.floor(bounds.width * 0.35), bounds.y, Math.max(2, Math.floor(bounds.width * 0.3)), bounds.height, [genome.subdivision, 'spine']);
      for (let index = 0; index < 3; index += 1) add(bounds.x + (index % 2 ? 0 : Math.floor(bounds.width * 0.58)), bounds.y + Math.floor(bounds.height * (0.18 + index * 0.23)), Math.max(2, Math.floor(bounds.width * 0.35)), 2 + random.int(0, 2), [genome.subdivision, 'branch']);
      break;
    case 'cavities': case 'tunnels':
      add(bounds.x, bounds.y, bounds.width, Math.max(2, Math.floor(bounds.height * 0.22)), [genome.subdivision, 'shell']);
      add(bounds.x + Math.floor(bounds.width * 0.16), bounds.y + Math.floor(bounds.height * 0.22), Math.max(2, Math.floor(bounds.width * 0.68)), Math.max(2, Math.floor(bounds.height * 0.5)), [genome.subdivision, 'cavity', 'recursive host']);
      add(bounds.x, bounds.y + Math.floor(bounds.height * 0.78), bounds.width, Math.max(2, Math.floor(bounds.height * 0.22)), [genome.subdivision, 'shell']);
      break;
    default: add(bounds.x, bounds.y, bounds.width, bounds.height, [genome.subdivision]);
  }
  return result;
}

export function localDialect(parent: CompositionDNA['dialect'], genome: CompositionGenome, seed: Seed): CompositionDNA['dialect'] {
  const random = new SeededRandom(deriveSeed(seed, 'local-dialect'));
  if (genome.dialectSystem === 'monoculture' || !random.bool(genome.localDialectVariance)) return parent;
  const substitutions: Record<string, string[]> = { structural: ['+', '=', '#', '│', '─', '/', '\\'], density: ['.', ':', '*', '#', '%'], ornament: ['o', 'x', '+', '✦', '^'], atmosphere: ['.', ':', "'", '`', '*'], inhabitant: ['o', 'v', '^', 'i', '·'] };
  const mutate = (key: keyof CompositionDNA['dialect']) => { const values = parent[key]; return random.bool(0.56) ? [...values.slice(0, Math.max(2, values.length - 1)), random.pick(substitutions[key])] : [...values]; };
  return { structural: mutate('structural'), density: mutate('density'), ornament: mutate('ornament'), atmosphere: mutate('atmosphere'), inhabitant: mutate('inhabitant') };
}

export function rhythmValue(mode: CompositionGenome['repetition'], index: number, total: number, seed: Seed): boolean {
  const random = new SeededRandom(deriveSeed(seed, `rhythm:${mode}:${index}`));
  if (mode === 'constant') return true;
  if (mode === 'alternating' || mode === 'mirrored') return index % 2 === 0;
  if (mode === 'grouped') return index % 4 !== 3;
  if (mode === 'fibonacci') return [0, 1, 2, 5, 8, 13, 21].includes(index);
  if (mode === 'accelerating') return random.bool(0.35 + index / Math.max(1, total) * 0.55);
  if (mode === 'decelerating') return random.bool(0.88 - index / Math.max(1, total) * 0.62);
  if (mode === 'sparse-to-dense') return random.bool(0.18 + index / Math.max(1, total) * 0.7);
  if (mode === 'dense-to-sparse') return random.bool(0.85 - index / Math.max(1, total) * 0.68);
  if (mode === 'interrupted' || mode === 'syncopated') return index % 5 !== 2 && random.bool(0.8);
  return random.bool(0.58);
}
