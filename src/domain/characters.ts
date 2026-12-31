import { SAFE_GLYPHS } from './glyphWidth';
import { inscriptionGlyphs } from './symbiotica';
import { SeededRandom } from '../utils/seededRandom';

/** The first default pool. */
export const EARLIER_DEFAULT =
  '█▀▄▌▐─│┌┐└┘├┤┬┴┼╭╮╰╯═║╔╗╚╝╬╨╥╳╠╣╦╩╱╲→←↑↓↔↕↗↘↙↖≈≠≡∴∵∆∑⊕⊗⇌⌁∿✦✧※⟡⎔∞↺↻⠂⠄⠆⠒⠲';

/** The pool that new quilts draw from. */
export const DEFAULT_CHARACTERS =
  EARLIER_DEFAULT +
  '&%$#@<>+=*/^' +
  '±×÷√∛∜∝∫∬∭∮∂∇∏∐∈∉∋∅∩∪⊂⊃⊄⊆⊇∀∃¬∧∨⊻⊢⊣⊤⊥≤≥≪≫≅≃≐∠∡∟∥∦⊖⊘⊙⊚∘⋆⇒⇔⇐⇑⇓↦‰°′″' +
  'βγδζηθλμξπρστφχψωΓΔΘΛΞΠΣΦΨΩℏℓℵℕℝℤℚℂÅ⌬⏣☉☿♀♁♂♃♄♅♆♇⚛☢☣⚗';

// Inscriptions are words, so they stay out of the editable set.
const editable = (glyph: string) => glyph !== ' ' && SAFE_GLYPHS.has(glyph) && !inscriptionGlyphs.includes(glyph);

const ramp = '.`\'‘’´·,-_:"“”~;^!|/\\<>+=?i1l()[]{}*rcvxzsLTJYtfjuneyoaCVXIFkZhdbpqKASPUGEHROQ023456789wmDN$&%#BMW8@';
const inks: [string, number][] = [
  ['⠂⠄', 0.05],
  ['⠆⠒⠲…⋯', 0.1],
  ['─│╱╲╭╮╰╯┌┐└┘⌁∿≈∴∵', 0.2],
  ['├┤┬┴→←↑↓↔↕↗↘↙↖∞↺↻≡≠∆⇌', 0.26],
  ['░═║┼╳╔╗╚╝╨╥', 0.3],
  ['╠╣╦╩∑✧⟡⎔※⊕⊗', 0.4],
  ['╬✦', 0.45],
  ['°′″∘⋆¬', 0.1],
  ['∠∟∡∥∦⊢⊣⊤⊥∧∨∩∪⊂⊃∝±×÷√≐≃ℓ', 0.22],
  ['∫∮∂∇∈∉∋∅∀∃⊄⊆⊇≤≥≪≫≅↦⇒⇐⇑⇓βγδζηθλμξπρστφχψω', 0.29],
  ['∛∜∬∭∏∐⊻⇔⊖⊘⊙⊚ΓΔΘΛΞΠΣΦΨΩℏÅ⌬⏣☉☿♀♁♂♃♄♅♆♇', 0.36],
  ['‰ℵℕℝℤℚℂ⚛☢☣⚗', 0.48],
  ['▒▀▄▌▐', 0.55],
  ['▓', 0.8],
  ['█', 1],
];
const weights = new Map<string, number>([...ramp].map((glyph, i, all) => [glyph, 0.04 + (0.48 * i) / all.length]));
for (const [glyphs, weight] of inks) for (const glyph of glyphs) weights.set(glyph, weight);
const weight = (glyph: string) => weights.get(glyph) ?? 0.35;

const kinds = ['█▓▒░▀▄▌▐', '─═-_~≈∿⌁⋯…=', '│║|!', '/╱', '\\╲', '┌┐└┘├┤┬┴┼╭╮╰╯╔╗╚╝╬╨╥╠╣╦╩+', "·.'`,:´‘’⠂⠄⠆⠒⠲"];
const kind = (glyph: string) => kinds.findIndex((group) => group.includes(glyph));

/** How differently two marks read: by the direction of the stroke, then by its weight. */
function distance(a: string, b: string) {
  return Math.abs(weight(a) - weight(b)) + (kind(a) >= 0 && kind(a) === kind(b) ? 0 : 0.35);
}

function nearest(glyph: string, options: string[]) {
  return options.reduce((best, option) => (distance(glyph, option) < distance(glyph, best) ? option : best));
}

/** Split typed input into the distinct usable characters and the ones Loom can't draw. */
export function parseCharacters(input: string) {
  const typed = [...new Set(input.replace(/\s/g, ''))];
  return {
    characters: typed.filter(editable).join(''),
    rejected: typed.filter((glyph) => !editable(glyph)),
  };
}

/** Raise this when the default pool grows, so that browsers pick up the additions once. */
export const POOL_VERSION = 2;

/** Add newer defaults to a pool built on the first ones, keeping anything typed in by hand. */
export function upgradePool(pool: string) {
  if (![...EARLIER_DEFAULT].every((glyph) => pool.includes(glyph))) return pool;
  return parseCharacters(DEFAULT_CHARACTERS + pool).characters;
}

export type SymbolChoice = {
  /** The pool to draw from. */
  characters?: string;
  /** How many of the pool to use. Omit for all of them. */
  symbolCount?: number;
  /** Shuffles which symbols are used, and for what. Omit to match similar marks. */
  symbolSeed?: string;
  /** Percentage of the characters to keep. Omit for all of them. */
  inkDensity?: number;
};

/** The symbols in use. Raising the count keeps the earlier ones and adds to them. */
export function chosenSymbols({ characters = '', symbolCount, symbolSeed }: SymbolChoice, seed: string) {
  const pool = [...parseCharacters(characters).characters];
  const all = !Number.isFinite(symbolCount) || symbolCount! >= pool.length;
  if (all && !symbolSeed) return pool.join('');
  return new SeededRandom((symbolSeed ?? seed) + '|symbols')
    .shuffle(pool)
    .slice(0, all ? pool.length : Math.max(1, Math.round(symbolCount!)))
    .join('');
}

/** Every editable character in the artwork, from heaviest to lightest. */
export function usedCharacters(lines: string[]) {
  return [...new Set(lines.join(''))]
    .filter(editable)
    .sort((a, b) => weight(b) - weight(a) || (a < b ? -1 : 1))
    .join('');
}

/**
 * Redraw with only the given characters. Every mark keeps its cell. New
 * characters take over from removed ones, or else share cells with a similar
 * mark. Any other removed character becomes the most similar one remaining.
 */
export function applyCharacters(
  lines: string[],
  characters: string,
  seed: string,
  symbolSeed?: string,
): string[] {
  const allowed = [...parseCharacters(characters).characters];
  if (!allowed.length) return lines;
  if (symbolSeed) return recast(lines, allowed, symbolSeed);
  const counts = new Map<string, number>();
  for (const glyph of lines.join('')) if (editable(glyph)) counts.set(glyph, (counts.get(glyph) ?? 0) + 1);
  const used = [...counts.keys()];
  const removed = used.filter((glyph) => !allowed.includes(glyph));
  const added = allowed.filter((glyph) => !counts.has(glyph));
  // Without a vacancy, share marks common enough for the newcomer to be seen.
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  const common = used.filter((glyph) => counts.get(glyph)! >= Math.max(8, total * 0.02));
  const hosts = removed.length ? removed : common.length ? common : used;
  if (!hosts.length) return lines;

  const pools = new Map<string, string[]>(removed.map((glyph) => [glyph, []]));
  for (const glyph of added) {
    const host = nearest(glyph, hosts);
    const pool = pools.get(host) ?? [host];
    pool.push(glyph);
    pools.set(host, pool);
  }
  for (const [glyph, pool] of pools) if (!pool.length) pool.push(nearest(glyph, allowed));

  return deal(lines, pools, new SeededRandom(seed + '|characters'));
}

/** Remove characters at random. Lower densities remove more from the same picture. */
export function thin(lines: string[], density: number, seed: string): string[] {
  const random = new SeededRandom(seed + '|density');
  return lines.map((line) =>
    [...line].map((glyph) => (random.next() * 100 < density ? glyph : ' ')).join(''),
  );
}

/** Give each kind of mark the next symbol in shuffled order. Commoner marks share out any extras. */
function recast(lines: string[], symbols: string[], symbolSeed: string) {
  const counts = new Map<string, number>();
  for (const glyph of lines.join('')) if (editable(glyph)) counts.set(glyph, (counts.get(glyph) ?? 0) + 1);
  const hosts = [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)! || (a < b ? -1 : 1));
  if (!hosts.length) return lines;
  const pools = new Map<string, string[]>(hosts.map((glyph, i) => [glyph, [symbols[i % symbols.length]]]));
  for (const symbol of symbols.slice(hosts.length)) {
    const host = hosts.reduce((best, glyph) =>
      counts.get(glyph)! / pools.get(glyph)!.length > counts.get(best)! / pools.get(best)!.length ? glyph : best,
    );
    pools.get(host)!.push(symbol);
  }
  return deal(lines, pools, new SeededRandom(symbolSeed + '|recast'));
}

/** Deal each pool like a deck, so that every member appears. */
function deal(lines: string[], pools: Map<string, string[]>, random: SeededRandom) {
  const decks = new Map<string, string[]>();
  return lines.map((line) =>
    [...line]
      .map((glyph) => {
        const pool = pools.get(glyph);
        if (!pool) return glyph;
        if (pool.length === 1) return pool[0];
        let deck = decks.get(glyph);
        if (!deck?.length) decks.set(glyph, (deck = random.shuffle(pool)));
        return deck.pop()!;
      })
      .join(''),
  );
}
