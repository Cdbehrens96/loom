import { expect, it } from 'vitest';
import { customResolution, quiltSize, RESOLUTION } from '../src/domain/format';
import { printStyles } from '../src/domain/printStyle';
import { validateQuiltDocument } from '../src/domain/serialization';
import { randomRecipe } from '../src/generation/randomRecipe';
import { localQuilt } from '../src/generation/variation';
import { documentToSvg, plate } from '../src/rendering/svg/exportSvg';

const styles = ['Original', ...printStyles] as const;
const sizes = Array.from(
  { length: (RESOLUTION.max - RESOLUTION.min) / RESOLUTION.step + 1 },
  (_, i) => RESOLUTION.min + i * RESOLUTION.step,
).filter((size) => size <= 48 || size % 8 === 0);

it('offers the standard plate as a slider stop and rejects sizes off the scale', () => {
  expect(sizes).toContain(RESOLUTION.default);
  expect(quiltSize()).toEqual({ canvasWidth: 120, canvasHeight: 60 });
  expect(quiltSize(1).canvasWidth).toBe(RESOLUTION.min);
  expect(quiltSize(9999).canvasWidth).toBe(RESOLUTION.max);
  expect(quiltSize(NaN).canvasWidth).toBe(RESOLUTION.default);
});

it.each(styles)('draws %s at every resolution, with and without a reference', (style) => {
  for (const [i, resolution] of sizes.entries())
    for (let k = 0; k < 2; k++) {
      const recipe = { ...randomRecipe(`resolution-${i}-${k}`), resolution };
      const fresh = localQuilt(recipe, style);
      const reference = localQuilt(
        { ...randomRecipe('source-' + k), resolution: sizes[(i * 7 + k * 5) % sizes.length] },
        'Original',
      );
      for (const doc of [fresh, localQuilt(recipe, style, reference)]) {
        expect(validateQuiltDocument(doc)).toEqual({ valid: true, errors: [] });
        expect([doc.text.width, doc.text.height]).toEqual([resolution, resolution / 2]);
        expect(doc.text.lines.join('').trim().length).toBeGreaterThan(0);
        expect(customResolution(doc)).toBe(resolution === 120 ? undefined : resolution);
      }
      expect(localQuilt(recipe, style).text.lines).toEqual(fresh.text.lines);
    }
}, 60000);

it('restores the original quilt when the slider returns to 120', () => {
  const recipe = randomRecipe('return');
  for (const style of styles) {
    const before = localQuilt(recipe, style);
    expect(localQuilt({ ...recipe, resolution: 200 }, style).id).not.toBe(before.id);
    expect(localQuilt({ ...recipe, resolution: 120 }, style)).toEqual(before);
  }
});

it('fills the square at every resolution without shrinking exported characters', () => {
  for (const resolution of sizes) {
    const doc = localQuilt({ ...randomRecipe('square'), resolution }, 'Offset');
    const { width, height, fontSize, positions, baseline } = plate(doc);
    expect(width).toBe(height);
    expect(width).toBeGreaterThanOrEqual(1104);
    expect(fontSize).toBeGreaterThanOrEqual(15);
    const xs = positions.split(' ').map(Number);
    const scale = width / 1104;
    expect(xs[0] / scale).toBeCloseTo(12, 1);
    expect(baseline(doc.text.height - 1)).toBeLessThan(height);
    expect(documentToSvg(doc)).toContain(`viewBox="0 0 ${width} ${height}"`);
  }
});

it('centers an unmarked small quilt at its original character size', () => {
  const doc = localQuilt({ ...randomRecipe('legacy'), resolution: 80 }, 'Quiet');
  delete doc.generationManifest!.resolution;
  expect(plate(doc)).toMatchObject({ width: 1104, height: 1104, fontSize: 15 });
});
