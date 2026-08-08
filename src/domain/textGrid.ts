import type { TextCellBounds } from './types';
import { sanitizeGlyph, sanitizeText } from './glyphWidth';

export type GridPoint = { x: number; y: number };
export type BorderSides = { top?: boolean; right?: boolean; bottom?: boolean; left?: boolean };
export type GridCollision = { x: number; y: number; existing: string; incoming: string };

function integer(value: number): boolean { return Number.isInteger(value); }

export class TextGrid {
  public readonly width: number;
  public readonly height: number;
  private readonly emojiMode: boolean;
  private readonly cells: string[][];

  public constructor(width: number, height: number, fill = ' ', emojiMode = false) {
    if (!integer(width) || !integer(height) || width < 1 || height < 1) throw new Error('TextGrid dimensions must be positive integers');
    this.width = width;
    this.height = height;
    this.emojiMode = emojiMode;
    const safeFill = sanitizeGlyph(fill, emojiMode);
    this.cells = Array.from({ length: height }, () => Array.from({ length: width }, () => safeFill));
  }

  public static blank(width: number, height: number, fill = ' ', emojiMode = false): TextGrid { return new TextGrid(width, height, fill, emojiMode); }

  public static fromLines(lines: string[], width = Math.max(1, ...lines.map((line) => [...line].length)), height = lines.length, emojiMode = false): TextGrid {
    const grid = new TextGrid(width, Math.max(1, height), ' ', emojiMode);
    lines.slice(0, height).forEach((line, y) => grid.writeText(0, y, line, { clip: true }));
    return grid;
  }

  public clone(): TextGrid {
    const clone = new TextGrid(this.width, this.height, ' ', this.emojiMode);
    for (let y = 0; y < this.height; y += 1) clone.cells[y] = [...this.cells[y]];
    return clone;
  }

  public validateBounds(bounds: TextCellBounds): boolean {
    return integer(bounds.x) && integer(bounds.y) && integer(bounds.width) && integer(bounds.height) && bounds.width >= 0 && bounds.height >= 0 && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= this.width && bounds.y + bounds.height <= this.height;
  }

  public readCell(x: number, y: number): string | undefined { return integer(x) && integer(y) && x >= 0 && y >= 0 && x < this.width && y < this.height ? this.cells[y][x] : undefined; }

  public writeCell(x: number, y: number, value: string, emojiMode = this.emojiMode): boolean {
    if (!integer(x) || !integer(y) || x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    const glyph = sanitizeGlyph(value, emojiMode);
    if ([...value].length > 1) throw new Error('A character cell accepts exactly one glyph');
    this.cells[y][x] = glyph;
    return true;
  }

  public writeText(x: number, y: number, value: string, options: { clip?: boolean; emojiMode?: boolean } = {}): number {
    const clip = options.clip ?? true;
    const emojiMode = options.emojiMode ?? this.emojiMode;
    const safe = sanitizeText(value, emojiMode);
    let written = 0;
    [...safe].forEach((glyph, index) => {
      const targetX = x + index;
      if ((!clip && (targetX < 0 || targetX >= this.width || y < 0 || y >= this.height)) || !this.writeCell(targetX, y, glyph, emojiMode)) return;
      written += 1;
    });
    return written;
  }

  public horizontalLine(x: number, y: number, length: number, glyph = '─'): void {
    for (let index = 0; index < length; index += 1) this.writeCell(x + index, y, glyph);
  }

  public verticalLine(x: number, y: number, length: number, glyph = '│'): void {
    for (let index = 0; index < length; index += 1) this.writeCell(x, y + index, glyph);
  }

  public rectangularBorder(bounds: TextCellBounds, style: 'single' | 'double' = 'single'): boolean {
    if (!this.validateBounds(bounds) || bounds.width < 2 || bounds.height < 2) return false;
    const chars = style === 'double' ? { tl: '╔', tr: '╗', bl: '╚', br: '╝', h: '═', v: '║' } : { tl: '┌', tr: '┐', bl: '└', br: '┘', h: '─', v: '│' };
    this.writeCell(bounds.x, bounds.y, chars.tl); this.writeCell(bounds.x + bounds.width - 1, bounds.y, chars.tr);
    this.writeCell(bounds.x, bounds.y + bounds.height - 1, chars.bl); this.writeCell(bounds.x + bounds.width - 1, bounds.y + bounds.height - 1, chars.br);
    this.horizontalLine(bounds.x + 1, bounds.y, bounds.width - 2, chars.h); this.horizontalLine(bounds.x + 1, bounds.y + bounds.height - 1, bounds.width - 2, chars.h);
    this.verticalLine(bounds.x, bounds.y + 1, bounds.height - 2, chars.v); this.verticalLine(bounds.x + bounds.width - 1, bounds.y + 1, bounds.height - 2, chars.v);
    return true;
  }

  public partialBorder(bounds: TextCellBounds, sides: BorderSides = { top: true, right: true, bottom: true, left: true }): boolean {
    if (!this.validateBounds(bounds) || bounds.width < 2 || bounds.height < 2) return false;
    if (sides.top) this.horizontalLine(bounds.x + 1, bounds.y, bounds.width - 2);
    if (sides.bottom) this.horizontalLine(bounds.x + 1, bounds.y + bounds.height - 1, bounds.width - 2);
    if (sides.left) this.verticalLine(bounds.x, bounds.y + 1, bounds.height - 2);
    if (sides.right) this.verticalLine(bounds.x + bounds.width - 1, bounds.y + 1, bounds.height - 2);
    if (sides.top && sides.left) this.writeCell(bounds.x, bounds.y, '┌');
    if (sides.top && sides.right) this.writeCell(bounds.x + bounds.width - 1, bounds.y, '┐');
    if (sides.bottom && sides.left) this.writeCell(bounds.x, bounds.y + bounds.height - 1, '└');
    if (sides.bottom && sides.right) this.writeCell(bounds.x + bounds.width - 1, bounds.y + bounds.height - 1, '┘');
    return true;
  }

  public fillRegion(bounds: TextCellBounds, glyph: string): boolean {
    if (!this.validateBounds(bounds)) return false;
    for (let y = bounds.y; y < bounds.y + bounds.height; y += 1) for (let x = bounds.x; x < bounds.x + bounds.width; x += 1) this.writeCell(x, y, glyph);
    return true;
  }

  public copyRegion(bounds: TextCellBounds): TextGrid {
    if (!this.validateBounds(bounds) || bounds.width < 1 || bounds.height < 1) throw new Error('Cannot copy an invalid region');
    const copy = new TextGrid(bounds.width, bounds.height, ' ', this.emojiMode);
    for (let y = 0; y < bounds.height; y += 1) for (let x = 0; x < bounds.width; x += 1) copy.writeCell(x, y, this.cells[bounds.y + y][bounds.x + x]);
    return copy;
  }

  public clip(bounds: TextCellBounds): TextGrid { return this.copyRegion(bounds); }

  public blit(source: TextGrid, destinationX: number, destinationY: number, options: { transparentSpaces?: boolean; clip?: boolean; detectCollisions?: boolean; emojiMode?: boolean } = {}): GridCollision[] {
    const transparentSpaces = options.transparentSpaces ?? false;
    const clip = options.clip ?? true;
    const collisions: GridCollision[] = [];
    for (let y = 0; y < source.height; y += 1) for (let x = 0; x < source.width; x += 1) {
      const glyph = source.readCell(x, y) ?? ' ';
      if (transparentSpaces && glyph === ' ') continue;
      const targetX = destinationX + x;
      const targetY = destinationY + y;
      if (!clip && (targetX < 0 || targetY < 0 || targetX >= this.width || targetY >= this.height)) throw new Error('TextGrid blit exceeds bounds');
      if (targetX < 0 || targetY < 0 || targetX >= this.width || targetY >= this.height) continue;
      const existing = this.readCell(targetX, targetY) ?? ' ';
      if (options.detectCollisions && existing !== ' ' && glyph !== ' ') collisions.push({ x: targetX, y: targetY, existing, incoming: glyph });
      this.writeCell(targetX, targetY, glyph, options.emojiMode ?? this.emojiMode);
    }
    return collisions;
  }

  public transparentSpaceBlit(source: TextGrid, destinationX: number, destinationY: number, emojiMode = this.emojiMode): GridCollision[] { return this.blit(source, destinationX, destinationY, { transparentSpaces: true, detectCollisions: true, emojiMode }); }
  public mergeRegion(source: TextGrid, bounds: TextCellBounds, transparentSpaces = true, emojiMode = this.emojiMode): GridCollision[] { if (!this.validateBounds(bounds) || bounds.width !== source.width || bounds.height !== source.height) throw new Error('Merge region dimensions do not match'); return this.blit(source, bounds.x, bounds.y, { transparentSpaces, detectCollisions: true, emojiMode }); }
  public detectCollisions(source: TextGrid, destinationX: number, destinationY: number, emojiMode = this.emojiMode): GridCollision[] { return this.blit(source, destinationX, destinationY, { transparentSpaces: true, detectCollisions: true, emojiMode }); }

  public centeredText(bounds: TextCellBounds, value: string, emojiMode = this.emojiMode): number { const text = sanitizeText(value, emojiMode).slice(0, bounds.width); return this.writeText(bounds.x + Math.max(0, Math.floor((bounds.width - [...text].length) / 2)), bounds.y, text, { emojiMode }); }
  public alignedText(bounds: TextCellBounds, value: string, alignment: 'left' | 'center' | 'right' = 'left', emojiMode = this.emojiMode): number { const text = sanitizeText(value, emojiMode).slice(0, bounds.width); const offset = alignment === 'right' ? bounds.width - [...text].length : alignment === 'center' ? Math.floor((bounds.width - [...text].length) / 2) : 0; return this.writeText(bounds.x + Math.max(0, offset), bounds.y, text, { emojiMode }); }
  public toLines(): string[] { return this.cells.map((row) => row.join('')); }
  public toText(): string { return this.toLines().join('\n'); }
}
