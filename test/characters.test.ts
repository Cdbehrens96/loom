import { expect, it } from 'vitest';
import {
  applyCharacters,
  chosenSymbols,
  DEFAULT_CHARACTERS,
  parseCharacters,
  EARLIER_DEFAULT,
  thin,
  upgradePool,
  usedCharacters,
} from '../src/domain/characters';
import { SAFE_GLYPHS } from '../src/domain/glyphWidth';
import { printStyles } from '../src/domain/printStyle';
import { validateQuiltDocument } from '../src/domain/serialization';
import { randomRecipe } from '../src/generation/randomRecipe';
import { localQuilt } from '../src/generation/variation';

const styles = ['Original', ...printStyles] as const;
const shape = (lines: string[]) => lines.join('\n').replace(/[^ \n]/g, '#');
const wordless = (seed: string) => {
  const recipe = randomRecipe(seed);
  return { ...recipe, controls: { ...recipe.controls, wordlessMode: true } };
};

it('separates usable characters from unsupported ones', () => {
  expect(parseCharacters('##a b\n🙂@')).toEqual({ characters: '#ab@', rejected: ['🙂'] });
  for (const glyph of SAFE_GLYPHS) if (parseCharacters(glyph).characters) expect(glyph).not.toBe(' ');
});

it('swaps a removed character for the one added in its place', () => {
  expect(applyCharacters(['█ ─█'], '─#', 's')).toEqual(['# ─#']);
});

it('replaces a removed character with the most similar one left', () => {
  expect(applyCharacters(['█▓─│'], '▓─│', 's')).toEqual(['▓▓─│']);
  expect(applyCharacters(['═─│'], '─│', 's')).toEqual(['──│']);
});

it('weaves in an added character without losing the existing ones', () => {
  const lines = Array(6).fill('██████ ──────');
  const result = applyCharacters(lines, '█─@#', 's');
  expect([...usedCharacters(result)].sort()).toEqual([...'█─@#'].sort());
  expect(shape(result)).toBe(shape(lines));
});

it('leaves the artwork alone for an empty or unchanged set', () => {
  const doc = localQuilt(wordless('same'), 'Offset');
  expect(applyCharacters(doc.text.lines, '', 's')).toBe(doc.text.lines);
  expect(applyCharacters(doc.text.lines, usedCharacters(doc.text.lines), 's')).toEqual(doc.text.lines);
  expect(localQuilt({ ...wordless('same'), characters: '' }, 'Offset')).toEqual(doc);
});

it.each(styles)('keeps the shape of %s and draws only the chosen characters', (style) => {
  for (const characters of ['#', '@%+-.', 'abcXYZ', '█░<&>'])
    for (const resolution of [40, 120, 200]) {
      const recipe = { ...wordless('pick-' + characters.length), resolution };
      const natural = localQuilt(recipe, style);
      const doc = localQuilt({ ...recipe, characters }, style);
      expect(validateQuiltDocument(doc)).toEqual({ valid: true, errors: [] });
      expect(shape(doc.text.lines)).toBe(shape(natural.text.lines));
      expect([...usedCharacters(doc.text.lines)].every((glyph) => characters.includes(glyph))).toBe(true);
      expect(doc.id).not.toBe(natural.id);
      expect(doc.generationManifest).toMatchObject({ characters, documentId: doc.id });
      expect(localQuilt({ ...recipe, characters }, style)).toEqual(doc);
      // Hand-picked letters still count as ink when the quilt becomes a reference.
      const next = localQuilt(wordless('next'), style, doc);
      expect(next.text.lines.join('').trim()).not.toBe('');
    }
});

it('ships a default pool with no duplicates or unsupported symbols', () => {
  expect(parseCharacters(DEFAULT_CHARACTERS)).toEqual({ characters: DEFAULT_CHARACTERS, rejected: [] });
});

it('uses the requested number of symbols, adding to them as the number rises', () => {
  const choice = { characters: DEFAULT_CHARACTERS, symbolSeed: 'shuffle' };
  let previous = '';
  for (const symbolCount of [1, 2, 5, 20, 60, 999]) {
    const chosen = chosenSymbols({ ...choice, symbolCount }, 'quilt');
    expect([...chosen].length).toBe(Math.min(symbolCount, [...DEFAULT_CHARACTERS].length));
    expect(chosen.startsWith(previous)).toBe(true);
    previous = chosen;
    const recipe = { ...wordless('count'), ...choice, symbolCount };
    const used = usedCharacters(localQuilt(recipe, 'Woodcut').text.lines);
    expect([...used].sort()).toEqual([...chosen].sort());
  }
  expect(chosenSymbols({ characters: 'ab' }, 'quilt')).toBe('ab');
});

it('randomizes symbols reproducibly without moving a mark', () => {
  const recipe = { ...wordless('random'), characters: DEFAULT_CHARACTERS };
  const plain = localQuilt(recipe, 'Offset');
  const a = localQuilt({ ...recipe, symbolSeed: 'a' }, 'Offset');
  const b = localQuilt({ ...recipe, symbolSeed: 'b' }, 'Offset');
  expect(new Set([plain, a, b].map((doc) => doc.text.lines.join())).size).toBe(3);
  expect(new Set([plain, a, b].map((doc) => doc.id)).size).toBe(3);
  expect(shape(a.text.lines)).toBe(shape(plain.text.lines));
  expect(localQuilt({ ...recipe, symbolSeed: 'a' }, 'Offset')).toEqual(a);
  expect(validateQuiltDocument(b)).toEqual({ valid: true, errors: [] });
});

it('removes characters progressively as density falls', () => {
  const lines = Array(50).fill('█'.repeat(100));
  const ink = (rows: string[]) => rows.join('').replaceAll(' ', '').length;
  expect(thin(lines, 100, 's')).toEqual(lines);
  expect(ink(thin(lines, 0, 's'))).toBe(0);
  expect(ink(thin(lines, 30, 's')) / 5000).toBeCloseTo(0.3, 1);
  const half = thin(lines, 50, 's').join(''),
    less = thin(lines, 20, 's').join('');
  expect([...less].every((glyph, i) => glyph === ' ' || half[i] !== ' ')).toBe(true);
});

it('records density with the quilt and stays valid when empty', () => {
  const recipe = { ...wordless('density'), characters: DEFAULT_CHARACTERS };
  for (const inkDensity of [0, 40]) {
    const doc = localQuilt({ ...recipe, inkDensity }, 'Woodcut');
    expect(validateQuiltDocument(doc)).toEqual({ valid: true, errors: [] });
    expect(doc.generationManifest?.inkDensity).toBe(inkDensity);
    expect(localQuilt(wordless('from-thin'), 'Quiet', doc).text.lines.join('').trim()).not.toBe('');
  }
  expect(localQuilt({ ...recipe, inkDensity: 100 }, 'Woodcut')).toEqual(localQuilt(recipe, 'Woodcut'));
});

it('adds newer defaults to an older pool without losing typed characters', () => {
  expect(upgradePool(EARLIER_DEFAULT)).toBe(DEFAULT_CHARACTERS);
  expect(upgradePool(EARLIER_DEFAULT + '~&')).toBe(DEFAULT_CHARACTERS + '~');
  expect(upgradePool('LOOM')).toBe('LOOM');
});
