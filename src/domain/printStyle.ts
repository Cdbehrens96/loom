import { hashSeed, SeededRandom } from '../utils/seededRandom.ts';

export const printStyles = ['Offset', 'Monument', 'Woodcut', 'Sequence', 'Perspective', 'Quiet'] as const;
export type PrintStyle = (typeof printStyles)[number];
export type LocalStyle = PrintStyle | 'Original';

export function isPrintStyle(value: unknown): value is PrintStyle {
  return printStyles.some((style) => style === value);
}

export function printStyleForSeed(seed: string): PrintStyle {
  return printStyles[hashSeed(seed) % printStyles.length];
}

// A batch of Varied generations explores every composition before repeating.
export function localStyleDeck(seed: string, previous?: LocalStyle) {
  const deck = new SeededRandom(seed).shuffle(printStyles);
  if (deck[0] === previous) deck.push(deck.shift()!);
  return deck;
}
