import { expect, it } from 'vitest';
import {
  DEFAULT_LOOK,
  LOOK_RANGES,
  noiseField,
  parseLook,
  parseRandomized,
  randomLook,
  type Look,
} from '../src/domain/look';
import { SeededRandom } from '../src/utils/seededRandom';
import { randomRecipe } from '../src/generation/randomRecipe';
import { localQuilt } from '../src/generation/variation';
import { documentToSvg, plate, SVG_CELL_METRICS } from '../src/rendering/svg/exportSvg';

const recipe = randomRecipe('look');
const doc = localQuilt(recipe, 'Offset');
const list = (value: string) => value.split(' ').map(Number);

it('leaves the standard drawing alone', () => {
  const svg = documentToSvg(doc);
  expect(documentToSvg(doc, false, DEFAULT_LOOK)).toBe(svg);
  expect(svg).not.toMatch(/transform=|stroke=/);
  expect(plate(doc).row(3)).toEqual({ x: plate(doc).positions, y: String(plate(doc).baseline(3)) });
});

it('stretches characters about the center of their own cells', () => {
  const m = SVG_CELL_METRICS;
  const middle = m.ascent - m.lineHeight / 2;
  const normal = plate(doc);
  for (const [scale, width, height] of [
    [0.5, 1, 1],
    [1, 5, 0.25],
    [3, 0.25, 5],
  ]) {
    const look = plate(doc, { ...DEFAULT_LOOK, scale, width, height });
    expect([look.width, look.height]).toEqual([normal.width, normal.height]);
    for (const i of [0, 40, 59]) {
      const x = list(look.row(i).x)[i] * width + (m.cellWidth * scale * width) / 2;
      const y = Number(look.row(i).y) * height - middle * scale * height;
      expect(x).toBeCloseTo(list(normal.positions)[i] + m.cellWidth / 2, 1);
      expect(y).toBeCloseTo(normal.baseline(i) - middle, 1);
    }
  }
});

it('offsets characters by smooth, repeatable noise within the strength', () => {
  const look = { ...DEFAULT_LOOK, noiseStrength: 10, noiseScale: 20 };
  const normal = plate(doc),
    moved = plate(doc, look);
  const limit = normal.width * 0.1 + 0.01;
  let furthest = 0;
  for (let i = 0; i < 60; i++) {
    const { x, y } = moved.row(i);
    expect(moved.row(i)).toEqual(plate(doc, look).row(i));
    const dx = list(x).map((value, j) => value - list(normal.positions)[j]);
    const dy = list(y).map((value) => value - normal.baseline(i));
    for (const offset of [...dx, ...dy]) {
      expect(Math.abs(offset)).toBeLessThanOrEqual(limit);
      furthest = Math.max(furthest, Math.abs(offset));
    }
  }
  expect(furthest).toBeGreaterThan(limit * 0.4);
  const field = noiseField('a');
  expect(Math.abs(field(3.2, 1.1) - field(3.201, 1.1))).toBeLessThan(0.01);
  expect(field(3.2, 1.1)).not.toBe(noiseField('b')(3.2, 1.1));
});

it('keeps the same warp when the resolution changes', () => {
  const look = { ...DEFAULT_LOOK, noiseStrength: 10, noiseScale: 30 };
  const fine = localQuilt({ ...recipe, resolution: 240 }, 'Offset');
  const shift = (quilt: typeof doc, column: number, row: number) =>
    (list(plate(quilt, look).row(row).x)[column] - list(plate(quilt).positions)[column]) / plate(quilt).width;
  expect(shift(fine, 100, 60)).toBeCloseTo(shift(doc, 50, 30), 2);
});

it('draws heavier and lighter weights as strokes', () => {
  const at = (weight: number) => plate(doc, { ...DEFAULT_LOOK, weight }).stroke;
  expect(at(400)).toBeUndefined();
  expect(at(900)).toMatchObject({ bold: true });
  expect(at(100)).toMatchObject({ bold: false });
  expect(at(900)!.width).toBeGreaterThan(at(600)!.width);
  expect(documentToSvg(doc, false, { ...DEFAULT_LOOK, weight: 100 })).toContain('stroke="#000000"');
  expect(documentToSvg(doc, true, { ...DEFAULT_LOOK, weight: 900 })).toContain('stroke="#000000"');
});

it('repairs stored settings', () => {
  expect(parseLook(undefined)).toEqual(DEFAULT_LOOK);
  expect(parseLook({ scale: 'big', width: 99, height: 0, weight: NaN })).toEqual({
    ...DEFAULT_LOOK,
    width: LOOK_RANGES.width.max,
    height: LOOK_RANGES.height.min,
  });
});

it('randomizes only the settings that are switched on, within their ranges', () => {
  const all = parseRandomized(undefined);
  expect(Object.values(all).every(Boolean)).toBe(true);
  const seen = new Map<string, Set<number>>();
  for (let i = 0; i < 400; i++) {
    const look = randomLook(DEFAULT_LOOK, all, new SeededRandom('r' + i));
    expect(parseLook(look)).toEqual(look);
    for (const [key, value] of Object.entries(look)) seen.set(key, (seen.get(key) ?? new Set()).add(value));
  }
  for (const values of seen.values()) expect(values.size).toBeGreaterThan(15);
  const current: Look = { ...DEFAULT_LOOK, width: 7, noiseStrength: 3 };
  const kept = randomLook(
    current,
    { ...parseRandomized({ width: false, noiseStrength: false }) },
    new SeededRandom('kept'),
  );
  expect(kept).toMatchObject({ width: 7, noiseStrength: 3 });
  expect(kept.height).not.toBe(current.height);
});
