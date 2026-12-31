import { expect, it } from 'vitest';
import { applyCharacters, parseCharacters, usedCharacters } from '../src/domain/characters';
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
