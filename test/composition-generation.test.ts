import { describe, expect, it } from 'vitest';
import { validateSafeText } from '../src/domain/glyphWidth';
import { generateQuilt } from '../src/generation/generate';
import { applyMutation } from '../src/generation/mutations/mutate';

export const GENERATION_GALLERY_FIXTURES = [
  ['a civilization built around a sleeping machine', 'gallery-machine-01', 'computational'],
  ['memory surviving the flood', 'gallery-flood-02', 'cartographic'],
  ['a monastery consumed by roots', 'gallery-roots-03', 'organic'],
  ['the last signal crossing an abandoned city', 'gallery-signal-04', 'signal'],
  ['fungus learning the architecture of a cathedral', 'gallery-fungus-05', 'architectural'],
  ['a map of grief becoming a garden', 'gallery-garden-06', 'atlas'],
  ['an observatory beneath geological pressure', 'gallery-strata-07', 'monumental'],
  ['workers repairing a god they no longer understand', 'gallery-repair-08', 'mythic'],
] as const;

describe('hierarchical composition generation', () => {
  it('keeps the procedural graph bounded, hierarchical, and text-native', () => {
    for (const [subject, seed, presetId] of GENERATION_GALLERY_FIXTURES) {
      const document = generateQuilt({ subject, seed, presetId });
      const composition = document.proceduralComposition!;
      expect(composition.nodes.length).toBeLessThanOrEqual(composition.budgets.nodes);
      expect(composition.nodes.some((node) => node.kind === 'mass')).toBe(true);
      expect(composition.nodes.some((node) => node.kind === 'structure')).toBe(true);
      expect(composition.nodes.some((node) => node.scale === 'macro')).toBe(true);
      expect(composition.nodes.some((node) => node.scale === 'motif' || node.scale === 'micro')).toBe(true);
      expect(composition.nodes.every((node) => node.bounds.x >= 0 && node.bounds.y >= 0 && node.bounds.x + node.bounds.width <= document.text.width && node.bounds.y + node.bounds.height <= document.text.height)).toBe(true);
      expect(document.text.lines).toHaveLength(document.text.height);
      expect(document.text.lines.every((line) => [...line].length === document.text.width)).toBe(true);
      expect(document.text.lines.flatMap((line) => validateSafeText(line, false))).toEqual([]);
    }
  });

  it('gives motifs explicit substrates and keeps inhabitants attached to support', () => {
    const document = generateQuilt({ subject: 'workers repairing a god they no longer understand', seed: 'attachment-01', presetId: 'computational' });
    const composition = document.proceduralComposition!;
    const structureIds = new Set(composition.nodes.filter((node) => node.kind === 'structure' || node.kind === 'segment').map((node) => node.id));
    const attached = composition.nodes.filter((node) => node.kind === 'motif' || node.kind === 'surface' || node.kind === 'habitat');
    expect(attached.length).toBeGreaterThan(0);
    expect(attached.every((node) => node.parentId && structureIds.has(node.parentId))).toBe(true);
    expect(composition.nodes.filter((node) => node.kind === 'habitat').every((node) => node.tags.some((tag) => tag.includes('supported')))).toBe(true);
  });

  it('produces structural diversity across the fixture gallery, not only glyph substitutions', () => {
    const signatures = GENERATION_GALLERY_FIXTURES.map(([subject, seed, presetId]) => generateQuilt({ subject, seed, presetId }).proceduralComposition!.signature);
    expect(new Set(signatures).size).toBeGreaterThanOrEqual(6);
    expect(new Set(GENERATION_GALLERY_FIXTURES.map(([subject, seed, presetId]) => generateQuilt({ subject, seed, presetId }).proceduralComposition!.dna.primaryGrammar)).size).toBeGreaterThanOrEqual(4);
  });

  it('keeps recursive subscenes integer-native and deterministic', () => {
    const first = generateQuilt({ subject: 'a shrine inside a machine chamber', seed: 'subscene-01', presetId: 'recursive', depth: 3 });
    const second = generateQuilt({ subject: 'a shrine inside a machine chamber', seed: 'subscene-01', presetId: 'recursive', depth: 3 });
    expect(first.proceduralComposition?.signature).toBe(second.proceduralComposition?.signature);
    expect(first.text.nestedQuilts.length).toBeGreaterThan(0);
    expect(first.text.nestedQuilts.every((entry) => entry.bounds.width >= 16 && entry.bounds.height >= 7)).toBe(true);
    expect(first.text.nestedQuilts.every((entry) => entry.document.text.lines.every((line) => [...line].length === entry.document.text.width))).toBe(true);
  });

  it('keeps wordless mode free of generated alphabetic labels and prose', () => {
    const document = generateQuilt({ subject: 'a monastery consumed by roots', seed: 'wordless-composition-01', presetId: 'organic', controls: { wordlessMode: true } });
    expect(document.text.lines.join('\n')).not.toMatch(/[A-Za-z]/);
    expect(document.text.regionMetadata.every((region) => !region.title)).toBe(true);
  });

  it('supports deterministic structural mutations', () => {
    const source = generateQuilt({ subject: 'memory surviving the flood', seed: 'mutation-composition-01', presetId: 'cartographic' });
    const first = applyMutation(source, { operation: 'change-primary-grammar', seed: 'mutation-composition-02' });
    const second = applyMutation(source, { operation: 'change-primary-grammar', seed: 'mutation-composition-02' });
    expect(first.proceduralComposition?.signature).toBe(second.proceduralComposition?.signature);
    expect(first.proceduralComposition?.signature).not.toBe(source.proceduralComposition?.signature);
    expect(first.history.at(-1)?.operation).toBe('change-primary-grammar');
  });

  it('exposes higher-order quality metrics without rejecting dense valid work', () => {
    const document = generateQuilt({ subject: 'a civilization built around a sleeping machine', seed: 'critic-composition-01', presetId: 'dense' });
    expect(document.quality.scores.silhouette).toBeGreaterThan(0);
    expect(document.quality.scores.scaleContrast).toBeGreaterThan(0);
    expect(document.quality.scores.motifCoherence).toBeGreaterThan(0);
    expect(document.quality.scores.structuralIntegrity).toBeGreaterThan(0);
    expect(document.quality.overall).toBeGreaterThan(0);
  });
});
