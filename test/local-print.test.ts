import { expect, it } from 'vitest';
import { printStyles, localStyleDeck } from '../src/domain/printStyle';
import { validateSafeText } from '../src/domain/glyphWidth';
import { deserializeDocument, serializeDocument } from '../src/domain/serialization';
import { composedQuilt, generateQuilt } from '../src/generation/generate';
import { randomRecipe } from '../src/generation/randomRecipe';
import { localQuilt, variationQuilt } from '../src/generation/variation';

const recipe = randomRecipe('studies');
const reference = composedQuilt(
  'ref',
  'hive',
  Array.from({ length: 60 }, (_, y) =>
    Array.from({ length: 120 }, (_, x) =>
      Math.abs(x - 60) + Math.abs(y - 30) * 2 < 55 ? (x % 12 < 4 ? '▓' : y % 4 === 0 ? '─' : ' ') : ' ',
    ).join(''),
  ),
  true,
);
const field = (lines: string[]) => lines.join('').replace(/[^ ]/g, '#');

it('uses every local composition before starting another cycle', () => {
  let previous;
  for (let i = 0; i < 30; i++) {
    const deck = localStyleDeck('cycle' + i, previous);
    expect(deck[0]).not.toBe(previous);
    expect(deck.slice().sort()).toEqual([...printStyles].sort());
    previous = deck.at(-1);
  }
});

it('recomposes the same unbroken reference with different silhouettes at a fixed seed', () => {
  const source = serializeDocument(reference);
  const fields = printStyles.map((style) => {
    const doc = localQuilt(recipe, style, reference);
    expect(doc.text.lines).toEqual(localQuilt(recipe, style, reference).text.lines);
    const reopened = deserializeDocument(serializeDocument(doc));
    expect(reopened.generationManifest).toMatchObject({ localStyle: style, referenceId: reference.id });
    expect(reopened.generationManifest?.model).toBeUndefined();
    expect(reopened.text.lines).toEqual(doc.text.lines);
    return field(doc.text.lines);
  });
  expect(new Set(fields).size).toBe(printStyles.length);
  for (const [i, a] of fields.entries())
    for (const b of fields.slice(i + 1)) {
      expect([...a].filter((c, j) => c !== b[j]).length).toBeGreaterThan(500);
    }
  expect(serializeDocument(reference)).toEqual(source);
});

it.each(printStyles)('varies %s at fixed cell size, with and without a saved reference', (style) => {
  const outputs = new Set<string>();
  for (let i = 0; i < 12; i++) {
    const request = randomRecipe('repeat-' + i);
    const doc = localQuilt(request, style, reference);
    expect(doc.text.lines).toHaveLength(60);
    expect(doc.text.lines.every((line) => line.length === 120 && !validateSafeText(line).length)).toBe(true);
    expect(doc.text.lines.join('').trim().length).toBeGreaterThan(0);
    outputs.add(field(doc.text.lines));
  }
  expect(outputs.size).toBeGreaterThanOrEqual(9);
  const fresh = localQuilt(recipe, style);
  expect(fresh.metadata.createdBy).toBe('local-generator');
  expect(fresh.generationManifest?.localStyle).toBe(style);
  expect(fresh.generationManifest?.referenceId).toBeUndefined();
  expect(fresh.text.lines).not.toEqual(localQuilt(recipe, style, reference).text.lines);
});

it('keeps Original available for both earlier local paths', () => {
  expect(localQuilt(recipe, 'Original').text.lines).toEqual(generateQuilt(recipe).text.lines);
  expect(localQuilt(recipe, 'Original', reference).text.lines).toEqual(
    variationQuilt(recipe, reference).text.lines,
  );
});
