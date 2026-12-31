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

describe('engraving and alignment', () => {
  it('centers full tier ornaments and aligns the stair independently of width', () => {
    const lines = draw('tiers ╲╱ 60 20 9 4 3\nband ─ 60 20 1 0 9');
    for (let n = 0; n < 3; n++) {
      const y = 20 + n * 3,
        w = 9 + n * 4;
      expect(lines[y].trim()).toHaveLength(2 * w + 1);
      expect(lines[y + 1].slice(60 - w, 64 - w)).toBe('│ ╲╱');
      expect(lines[y + 1].slice(57 + w, 61 + w)).toBe('╲╱ │');
      expect(lines[y + 2].slice(58, 63)).toBe('│───│');
    }
  });

  it('protects neighbouring foreground marks and mirrors directional strokes', () => {
    const lines = draw(
      'fill . 0 0 50 0 50 20 0 20\nlayer cut silhouette\nmirror 25 stamp 10 10 ╭─;╱ \nstamp 12 10 +',
    );
    expect(lines[10].slice(7, 16)).toBe('.  ╭─+  .');
    expect(lines[10].slice(38, 43)).toBe(' ─╮  ');
    expect(lines[11][40]).toBe('╲');
    expect(lines[9].slice(8, 15)).toBe('       ');
    expect(lines[8].slice(8, 15)).toBe('.......');
    const seal = draw('seal 21 3 ✦;╱ ╲;╲╱');
    expect(seal[3][21]).toBe('✦');
    expect(seal[4].slice(20, 23)).toBe('╱ ╲');
  });

  it('joins corners, translates waves, and confines the fracture to its chosen rows', () => {
    const lines = draw('path AUTO 1 4 4 4 4 8 1 8\nrepeat 2 2 5 wave + 0 10 10 2 8\nsplit 4 10 10 3');
    expect(lines[4].trim()).toBe('───┐');
    expect(lines[8].slice(1, 5)).toBe('───┘');
    expect(lines[10][7]).toBe('+');
    expect(lines[12][2]).toBe('+');
    expect(lines[17][4]).toBe('+');
    expect(lines[15][6]).toBe('+');
  });

  it('renders distinct textures and records the selected composition in the saved document', () => {
    const textures = ['SILK', 'REED', 'MIST', 'LIGHT', 'FADE', 'LACE'];
    const prints = textures.map((t) => draw('oval ' + t + ' 60 30 35 13').join(''));
    expect(new Set(prints).size).toBe(textures.length);
    expect(prints.every((p) => p.length === 7200 && !/\p{L}/u.test(p))).toBe(true);
    const doc = modelQuilt('seed', 'zenith', base + 'seal 60 20 ╱╲;╲╱', 'gpt-6-luna', true, true, 'Monument');
    expect(deserializeDocument(serializeDocument(doc)).generationManifest?.model?.style).toBe('Monument');
  });

  it('bounds modifiers and procedural shapes', () => {
    for (const s of [
      'mirror 60 mirror 30 stamp 1 1 ·',
      'mirror 60 repeat 4 1 1 path ─ 0 0 1 1',
      'tiers ╳ 40 2 8 3 40',
      'wave + 0 70 25 2 0',
      'band ─ 60 10 5 1 70',
      'split 1 1 90 300',
    ])
      expect(() => draw(s)).toThrow();
  });
});
