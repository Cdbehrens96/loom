import { describe, expect, it } from 'vitest';
import { TextGrid } from '../src/domain/textGrid';

describe('TextGrid', () => {
  it('creates, reads, and writes integer character cells', () => {
    const grid = TextGrid.blank(8, 3);
    expect(grid.readCell(0, 0)).toBe(' ');
    expect(grid.writeCell(2, 1, '✦')).toBe(true);
    expect(grid.readCell(2, 1)).toBe('✦');
    expect(grid.writeCell(80, 1, 'x')).toBe(false);
    expect(() => grid.writeCell(0, 0, 'ab')).toThrow(/one glyph/i);
  });

  it('writes text, lines, borders, and aligned labels', () => {
    const grid = TextGrid.blank(16, 6);
    grid.writeText(1, 1, 'MEMORY');
    grid.horizontalLine(2, 2, 5);
    grid.verticalLine(8, 2, 3);
    grid.rectangularBorder({ x: 0, y: 0, width: 10, height: 5 });
    grid.partialBorder({ x: 10, y: 0, width: 6, height: 5 }, { top: true, left: true });
    grid.centeredText({ x: 0, y: 5, width: 16, height: 1 }, 'END');
    expect(grid.toLines()).toEqual(['┌────────┐┌──── ', '│MEMORY  ││     ', '│ ───── │││     ', '│       │││     ', '└────────┘      ', '      END       ']);
  });

  it('clips, blits, merges, and reports collisions', () => {
    const grid = TextGrid.blank(10, 4);
    const source = TextGrid.fromLines(['ABCD', 'EFGH'], 4, 2);
    expect(grid.blit(source, 8, 3).length).toBe(0);
    expect(grid.readCell(9, 3)).toBe('B');
    const clipped = source.clip({ x: 1, y: 0, width: 2, height: 2 });
    expect(clipped.toLines()).toEqual(['BC', 'FG']);
    grid.writeCell(2, 1, 'X');
    const collisions = grid.transparentSpaceBlit(source, 1, 1);
    expect(collisions.some((collision) => collision.x === 2 && collision.y === 1)).toBe(true);
    expect(grid.mergeRegion(TextGrid.fromLines(['12', '34'], 2, 2), { x: 5, y: 1, width: 2, height: 2 }).length).toBe(0);
  });

  it('validates bounds and preserves exact line width', () => {
    const grid = TextGrid.blank(5, 2);
    expect(grid.validateBounds({ x: 0, y: 0, width: 5, height: 2 })).toBe(true);
    expect(grid.validateBounds({ x: 0.5, y: 0, width: 2, height: 1 })).toBe(false);
    expect(grid.toLines().every((line) => [...line].length === 5)).toBe(true);
  });

  it('keeps optional emoji mode explicit and local to the grid', () => {
    const plain = TextGrid.blank(3, 1);
    const emoji = TextGrid.blank(3, 1, ' ', true);
    plain.writeCell(0, 0, '✿');
    emoji.writeCell(0, 0, '✿');
    expect(plain.readCell(0, 0)).toBe('?');
    expect(emoji.readCell(0, 0)).toBe('✿');
  });
});
