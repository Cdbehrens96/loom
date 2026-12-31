import { describe, expect, it } from 'vitest';
import { renderLayers } from '../src/generation/layers';
import { modelQuilt } from '../src/generation/generate';
import { deserializeDocument, serializeDocument } from '../src/domain/serialization';
import { documentToText, documentToSvg } from '../src/rendering/svg/exportSvg';

const base = 'layer backdrop\npath ─ 0 59 119 59\nlayer foreground\n';
const draw = (s: string) => renderLayers(base + s, 'test').lines;

describe('layered text prints', () => {
  it('preserves coordinates, negative space and stroke order through export and import', () => {
    const program = base + 'fill # 1 1 9 1 9 5 1 5\nstamp 2 2 + @; / ;╱╲\npath AUTO 0 0 0 4';
    const doc = modelQuilt('test', 'little house', program, 'gpt-6-luna', true, true);
    const lines = doc.text.lines;
    expect(lines).toHaveLength(60);
    expect(lines.every((l) => l.length === 120)).toBe(true);
    expect(lines[2].slice(0, 7)).toBe('│#+# ##');
    expect(lines[3].slice(0, 5)).toBe('│##/#');
    expect(lines[4].slice(0, 5)).toBe('│#╱╲#');
    expect(lines[59]).toBe('─'.repeat(120));
    expect(doc.generationManifest?.model).toMatchObject({
      id: 'gpt-6-luna',
      iterations: 2,
      operationPlan: program,
    });
    expect(documentToText(doc)).toBe(lines.join('\n'));
    expect(documentToSvg(doc)).not.toContain('foreground');
    expect(deserializeDocument(serializeDocument(doc)).text.lines).toEqual(lines);
  });

  it('tiles transparent hatching, knocks out holes, and repeats without changing radii', () => {
    const lines = draw('fill .,;# 0 0 8 0 8 6 0 6\nrepeat 2 9 0 oval @ 3 3 2 1\nrepeat 2 9 0 ring + 3 3 2 1');
    expect(lines[0].slice(0, 9)).toBe('. . . . .');
    expect(lines[3].slice(0, 15)).toBe('#+   +### +   +');
    expect(draw('repeat 3 -1 1 stamp 119 0 (oo)')[2].slice(-3)).toBe('(00');
    expect(draw('path AUTO 1 0 5 0 12')[0].trim()).toBe('─────');
  });

  it('scatters deterministically within bounds and never emits raw labels', () => {
    const program = base + 'scatter ✧ 80 1 1 88 40';
    const { lines } = renderLayers(program, 'first');
    expect(lines).toEqual(renderLayers(program, 'first').lines);
    expect(lines).not.toEqual(renderLayers(program, 'second').lines);
    expect(lines.join('')).not.toMatch(/\p{L}/u);
    expect(lines.slice(41, 59).join('').trim()).toBe('');
  });

  it('rejects malformed, executable, unbounded and empty programs', () => {
    for (const bad of [
      'repeat 2 1 1 repeat 2 1 1 stamp 0 0 +',
      'repeat 999999 1 1 stamp 0 0 +',
      'repeat 32 0 0 stamp 0 0 *\n'.repeat(26),
      'path AUTO -9999 1 9 1',
      'oval + 1 1 2 -1',
      'fill * 1 1 2 2',
      'scatter * 241 0 0 110 55',
      'stamp 1 2 HELLO',
      'stamp 2 3 ' + '*'.repeat(1025),
      'fetch("https://example.org")',
      'layer\n'.repeat(20),
      'path @ 0 59 119 59',
    ])
      expect(() => draw(bad)).toThrow();
    expect(() => renderLayers('layer\npath * 0 0 88 0', 'seed')).toThrow();
  });
});
