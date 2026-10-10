import { describe, expect, it } from 'vitest';
import { randomRecipe } from '../src/generation/randomRecipe';
import { generateQuilt } from '../src/generation/generate';
import { validateQuiltDocument } from '../src/domain/serialization';
import { PRESETS } from '../src/generation/presets';
import { paletteContrast } from '../src/rendering/palette';

describe('one-press recipes', () => {
  it('samples every generation control, reproducibly, across coherent valid diverse recipes', () => {
    const recipes = Array.from({ length: 160 }, (_, i) => randomRecipe(`recipe-${i}`));
    expect(randomRecipe('same')).toEqual(randomRecipe('same'));
    for (const key of Object.keys(PRESETS[0].controls)) {
      expect(recipes.every(recipe => key in recipe.controls!)).toBe(true);
      expect(new Set(recipes.map(recipe => recipe.controls![key as keyof typeof recipe.controls])).size).toBeGreaterThan(1);
    }
    const documents = recipes.map(generateQuilt);
    for (const document of documents) {
      expect(validateQuiltDocument(document), document.seed).toEqual({ valid: true, errors: [] });
      expect(document.text.lines.length).toBe(document.text.height);
      expect(document.text.lines.every(line => [...line].length === document.text.width)).toBe(true);
      expect(document.artDirection.controls.wordlessMode ? document.artDirection.controls.titleFrequency === 0 : true).toBe(true);
      expect(document.quality.dimensions?.technical).toBeGreaterThanOrEqual(90);
      expect(document.palette.colors.every(color => paletteContrast(color, document.palette.background) >= 4.5)).toBe(true);
    }
    expect(new Set(recipes.map(recipe => recipe.presetId)).size).toBe(16);
    expect(new Set(recipes.map(recipe => recipe.topologyFamily)).size).toBe(9);
    expect(new Set(recipes.map(recipe => recipe.subject)).size).toBe(12);
    expect(new Set(documents.map(document => document.text.lines.join('\n'))).size).toBe(160);
    expect(new Set(documents.map(document => document.proceduralComposition?.dna.genome.silhouette)).size).toBeGreaterThanOrEqual(5);
  });
});

it('rejects malformed import presentation data before rendering', () => {
  const document = generateQuilt(randomRecipe('import-shape'));
  for (const key of ['metadata', 'palette', 'artDirection', 'topology', 'quality', 'generation']) {
    expect(validateQuiltDocument({ ...document, [key]: null }).valid).toBe(false);
  }
  expect(validateQuiltDocument({ ...document, root: { ...document.root, children: null } }).valid).toBe(false);
});
