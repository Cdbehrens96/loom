import { expect, it } from 'vitest';
import { validateSafeText } from '../src/domain/glyphWidth';
import { composedQuilt } from '../src/generation/generate';
import { variationQuilt } from '../src/generation/variation';
import { randomRecipe } from '../src/generation/randomRecipe';

function reference(draw: (row: number) => string) {
  const lines = Array.from({ length: 60 }, (_, y) => draw(y).padEnd(120));
  return composedQuilt('source', 'glass', lines, true);
}

function variations(source: ReturnType<typeof reference>) {
  return Array.from({ length: 24 }, (_, i) => {
    const recipe = randomRecipe('glass-' + i);
    const doc = variationQuilt({ ...recipe, controls: { ...recipe.controls, wordlessMode: true } }, source);
    expect(doc.generationManifest?.referenceId).toEqual(source.id);
    expect(doc.text.lines).toHaveLength(60);
    expect(doc.text.lines.every((line) => line.length === 120 && !validateSafeText(line).length)).toBe(true);
    return doc.text.lines;
  });
}

it('leaves closed interiors empty and keeps both sides of a continuous outline aligned', () => {
  const source = reference((y) => {
    if (y === 9 || y === 50)
      return ' '.repeat(20) + (y === 9 ? '╭' : '╰') + '─'.repeat(78) + (y === 9 ? '╮' : '╯');
    if (y > 9 && y < 50) return ' '.repeat(20) + '│' + ' '.repeat(78) + '│';
    return '';
  });
  for (const rows of variations(source)) {
    const top = rows.findIndex((line) => /╭[═─]{78}╮/.test(line));
    expect(top).toBeGreaterThanOrEqual(0);
    const left = rows[top].search(/╭[═─]{78}╮/);
    expect(rows[top][left + 79]).toBe('╮');
    expect(rows[top + 41][left] + rows[top + 41][left + 79]).toBe('╰╯');
    expect(
      rows
        .slice(top + 1, top + 41)
        .every((line) => line.slice(left, left + 80) === '│' + ' '.repeat(78) + '│'),
    ).toBe(true);
  }
});

it('reorders separate panels without losing a figure or cutting through its rows', () => {
  const source = reference((y) => {
    const right = y < 29 ? '2' : '4',
      left = y < 29 ? '1' : '3';
    return y === 29 || y === 30 ? '' : left.repeat(59) + '  ' + right.repeat(59);
  });
  const orders = new Set();
  for (const rows of variations(source)) {
    expect(rows[29] + rows[30]).toBe(' '.repeat(240));
    const order = [rows[0][0], rows[0][61], rows[31][0], rows[31][61]];
    expect(order.slice().sort().join('')).toBe('1234');
    orders.add(order.join(''));
    for (const i of [0, 2]) {
      const y = i === 0 ? 0 : 31;
      expect(rows.slice(y, y + 29)).toEqual(
        Array(29).fill(order[i].repeat(59) + '  ' + order[i + 1].repeat(59)),
      );
    }
  }
  expect(orders.size).toBeGreaterThan(4);
});

it('keeps sparse work sparse and caps new background marks even after reflection', () => {
  const source = reference((y) => (y < 10 ? ' '.repeat(28) + '|  0  |  0  |' : ''));
  const prints = variations(source);
  for (const rows of prints) {
    const marks = rows.join('').replaceAll(' ', '');
    expect(marks.split('0').length - 1).toBeGreaterThanOrEqual(20);
    expect(marks.length).toBeLessThanOrEqual(50 * 2 * 1.27);
  }
  expect(new Set(prints.map((lines) => lines.join(''))).size).toBeGreaterThan(12);
});
