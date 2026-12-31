import { describe, expect, it } from 'vitest';
import { generateQuilt } from '../src/generation/generate';
import { randomRecipe } from '../src/generation/randomRecipe';
import { deserializeDocument, serializeDocument } from '../src/domain/serialization';
import { inscriptions } from '../src/domain/symbiotica';
import { documentToSvg, documentToText } from '../src/rendering/svg/exportSvg';

describe('monochrome plates', () => {
  it('keeps fixed output metrics even across sparse and dense presets and old control overrides', () => {
    const occupancy = (presetId: string) => {
      const document = generateQuilt({
        presetId,
        seed: 'plate',
        subject: 'ocean',
        controls: { canvasWidth: 70, canvasHeight: 20 },
      });
      const svg = documentToSvg(document);
      expect(svg).toContain('viewBox="0 0 1104 1104"');
      expect(svg).toContain('font-size="15px"');
      expect(svg.match(/<text [^>]*style="white-space:pre"/g)).toHaveLength(60);
      expect(document.text.lines.every((line) => [...line].length === 120)).toBe(true);
      return documentToText(document).replace(/\s/g, '').length;
    };
    expect(occupancy('sparse')).toBeLessThan(occupancy('dense'));
  });

  it('keeps old matrices intact and ignores saved colors in both polarities', () => {
    const source = generateQuilt({ seed: 'legacy', subject: 'city' });
    const old = deserializeDocument(
      serializeDocument({
        ...source,
        palette: { ...source.palette, background: '#123456', foreground: '#abcdef', colors: ['red', 'blue'] },
        text: { ...source.text, width: 5, height: 1, lines: [' <&> '], regionMetadata: [] },
      }),
    );
    for (const inverted of [true, false]) {
      const svg = documentToSvg(old, inverted);
      expect(svg).toContain('viewBox="0 0 1104 1104"');
      expect(svg).toContain(' &lt;&amp;&gt; ');
      expect(svg).not.toMatch(/#123456|#abcdef|red|blue/);
    }
    expect(documentToText(old)).toBe(' <&> ');
  });

  it('gives a single Symbiotica inscription to about one recipe in a hundred', () => {
    const recipes = Array.from({ length: 5000 }, (_, i) => randomRecipe('words-' + i));
    const marked = recipes.filter((recipe) => !recipe.controls?.wordlessMode);
    expect(marked.length).toBeGreaterThan(25);
    expect(marked.length).toBeLessThan(75);
    expect(inscriptions).toContain('सεεድ');
    for (const recipe of marked) {
      const doc = generateQuilt(recipe);
      const letters = documentToText(doc).match(/\p{L}+/gu);
      expect(letters).toEqual([doc.text.lines.at(-1)!.trim()]);
      expect(inscriptions).toContain(letters![0]);
      expect(deserializeDocument(serializeDocument(doc)).text.lines).toEqual(doc.text.lines);
    }
  });

  it('reserves each panel and gutter cell once, without clipped children or substituted glyphs', () => {
    for (let i = 0; i < 100; i++) {
      const doc = generateQuilt(randomRecipe('panels-' + i));
      const { lines, regionMetadata, relationships, nestedQuilts } = doc.text;
      expect(lines.join('')).not.toMatch(/[A-Za-z?]/);
      const cells = new Set<number>();
      for (const { bounds: b, localLines } of regionMetadata) {
        for (let y = 0; y < b.height; y++) {
          expect(localLines[y]).toBe(lines[b.y + y].slice(b.x, b.x + b.width));
          for (let x = 0; x < b.width; x++) cells.add((b.y + y) * 120 + b.x + x);
        }
      }
      expect(cells.size).toBe(regionMetadata.reduce((sum, { bounds }) => sum + bounds.width * bounds.height, 0));
      for (const { cell, glyph } of relationships) {
        expect(cells.has(cell!.y * 120 + cell!.x)).toBe(false);
        expect(lines[cell!.y][cell!.x]).toBe(glyph);
      }
      for (const { bounds: b, document } of nestedQuilts) {
        expect(document.text.lines).toEqual(
          lines.slice(b.y, b.y + b.height).map((line) => line.slice(b.x, b.x + b.width)),
        );
      }
    }
  });
});

it('builds linked colonies with a repeated face and both light and heavy strokes', () => {
  const shapes = new Set<string>();
  const faces = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const doc = generateQuilt({ seed: 'colony-' + i, subject: 'city', presetId: 'monumental' });
    const rows = documentToText(doc);
    shapes.add(doc.topology.description);
    faces.add(doc.artDirection.symbient.kaomoji);
    expect(doc.topology.name).toBe('colony');
    expect(rows).toMatch(/[▀▄═]/);
    expect(rows).toMatch(/[╱╲/\\]/);
    expect(rows).not.toMatch(/[A-Za-z?]/);
    expect(rows.split(doc.artDirection.symbient.kaomoji[0]).length).toBeGreaterThan(10);
    expect(doc.text.relationships.length).toBeGreaterThan(3);
  }
  expect(shapes.size).toBeGreaterThan(10);
  expect(faces.size).toBeGreaterThan(6);
});
