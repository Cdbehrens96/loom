import { describe, expect, it } from 'vitest';
import { countSceneNodes } from '../src/domain/scene';
import { deserializeDocument, serializeDocument, validateQuiltDocument } from '../src/domain/serialization';
import { applyMutation } from '../src/generation/mutations/mutate';
import { generateQuilt } from '../src/generation/generate';
import { PRESETS } from '../src/generation/presets';
import { generateTopology } from '../src/generation/topologies';
import { interpretSubject } from '../src/generation/semantics/interpreter';
import { deriveSeed, SeededRandom } from '../src/utils/seededRandom';
import { documentToSvg, documentToText } from '../src/rendering/svg/exportSvg';
import { quiltDocumentToPrompt } from '../src/export/quiltPrompt';
import { ensureTextFilename, extractTextArtifact } from '../src/export/textArtifact';

describe('text-native Quilt generation', () => {
  it('is reproducible from the same subject, preset, topology, and seed', () => {
    const first = generateQuilt({ subject: 'abandoned city memory', seed: 'reproducible-01', presetId: 'recursive', topologyFamily: 'nested' });
    const second = generateQuilt({ subject: 'abandoned city memory', seed: 'reproducible-01', presetId: 'recursive', topologyFamily: 'nested' });
    expect(serializeDocument(first)).toBe(serializeDocument(second));
    expect(documentToText(first)).toBe(documentToText(second));
  });

  it('derives stable independent child seeds', () => {
    expect(deriveSeed('seed', 'topology')).toBe(deriveSeed('seed', 'topology'));
    expect(deriveSeed('seed', 'topology')).not.toBe(deriveSeed('seed', 'palette'));
    const random = new SeededRandom('seed');
    expect(random.fork('region').next()).toBe(new SeededRandom('seed').fork('region').next());
  });

  it('keeps every text topology within integer character bounds and varies panel areas', () => {
    const semantic = interpretSubject('a living archive', 'topologies');
    const preset = PRESETS.find((entry) => entry.id === 'classic')!;
    const families = [...new Set(PRESETS.map((entry) => entry.topology))];
    for (const family of families) {
      const topology = generateTopology({ seed: family, family, controls: preset.controls, semantic });
      expect(topology.regions.length).toBeGreaterThan(2);
      expect(topology.regions.some((region) => region.role === 'dominant' || region.role === 'monument')).toBe(true);
      const areaVariance = Math.max(...topology.regions.map((region) => region.areaWeight)) - Math.min(...topology.regions.map((region) => region.areaWeight));
      if (family === 'classic-grid') expect(areaVariance).toBeGreaterThanOrEqual(0);
      else expect(areaVariance).toBeGreaterThan(1);
      for (const region of topology.regions) {
        expect(Number.isInteger(region.x)).toBe(true);
        expect(Number.isInteger(region.y)).toBe(true);
        expect(region.x).toBeGreaterThanOrEqual(0);
        expect(region.y).toBeGreaterThanOrEqual(0);
        expect(region.x + region.width).toBeLessThanOrEqual(topology.width);
        expect(region.y + region.height).toBeLessThanOrEqual(topology.height);
      }
    }
  });

  it('keeps recursive generation bounded by the semantic budget', () => {
    const document = generateQuilt({ subject: 'recursive signal archive', seed: 'budget-01', presetId: 'recursive', depth: 3, nodeBudget: 220, controls: { maxNodeCount: 220 } });
    expect(countSceneNodes(document.root)).toBeLessThanOrEqual(180);
    expect(document.text.lines.length).toBe(document.text.height);
  });

  it('round trips versioned text JSON and rejects legacy graphical imports', () => {
    const document = generateQuilt({ subject: 'ritual threshold', seed: 'json-01', presetId: 'mythic' });
    const restored = deserializeDocument(serializeDocument(document));
    expect(restored.schemaVersion).toBe('2.0');
    expect(restored.text.lines).toEqual(document.text.lines);
    expect(validateQuiltDocument(restored).valid).toBe(true);
    expect(() => deserializeDocument('{"schemaVersion":"1.0","root":{}}')).toThrow(/legacy|2.0/i);
  });

  it('rejects imported glyphs outside the default one-cell safety dialect', () => {
    const document = generateQuilt({ subject: 'width safety', seed: 'safe-glyph-01', presetId: 'classic' });
    const parsed = JSON.parse(serializeDocument(document)) as typeof document;
    parsed.text.lines[0] = `🙂${parsed.text.lines[0].slice(1)}`;
    expect(() => deserializeDocument(JSON.stringify(parsed))).toThrow(/unsupported-width|glyph/i);
  });

  it('can compile a wordless glyph-only field with no English in its visible rows', () => {
    const document = generateQuilt({ subject: 'a silent machine garden', seed: 'wordless-01', presetId: 'classic', controls: { wordlessMode: true } });
    expect(document.text.lines.join('\n')).not.toMatch(/[A-Za-z]/);
    expect(document.text.regionMetadata.every((region) => !region.title)).toBe(true);
    expect(document.text.lines.some((line) => /[┌┐└┘─│░▒▓█⌁∿✦⟡]/u.test(line))).toBe(true);
    expect(documentToText(document)).toBe(document.text.lines.join('\n'));
  });

  it('builds a deterministic setting-specific continuation prompt', () => {
    const document = generateQuilt({ subject: 'abandoned signal garden', seed: 'prompt-01', presetId: 'recursive', topologyFamily: 'nested' });
    const prompt = quiltDocumentToPrompt(document);
    expect(prompt).toContain('SEMANTIC FIELD');
    expect(prompt).toContain(document.metadata.subject);
    expect(prompt).toContain(document.topology.name);
    expect(prompt).toContain(document.text.lines[0]);
    expect(prompt).toContain('Quilt may break the grid, but it may never break text.');
    expect(prompt).toContain('plain-text file named');
    expect(prompt).toContain('RICHNESS AND ANTI-SPARSITY CONTRACT');
    expect(prompt).toContain('Do not return an explanation');
    expect(prompt).toContain('FILE_CREATION_UNAVAILABLE');
    expect(prompt).toBe(quiltDocumentToPrompt(document));
  });

  it('turns an inline LLM response into a safe .txt artifact without trimming art cells', () => {
    const response = '```text\n  ┌─┐\n  └─┘\n```\n';
    expect(extractTextArtifact(response)).toBe('  ┌─┐\n  └─┘');
    expect(ensureTextFilename('signal continuation')).toBe('signal-continuation.txt');
    expect(ensureTextFilename('signal continuation.md')).toBe('signal-continuation.txt');
  });

  it('mutates text deterministically and preserves locked panels', () => {
    const document = generateQuilt({ subject: 'machine garden', seed: 'mutation-01', presetId: 'organic' });
    const target = document.text.regionMetadata.find((region) => region.semanticRole !== 'void')!;
    const lockedDocument = { ...document, text: { ...document.text, regionMetadata: document.text.regionMetadata.map((region) => region.id === target.id ? { ...region, locked: true } : region) } };
    const first = applyMutation(lockedDocument, { operation: 'mutate-region', seed: 'mutation-seed', selectedNodeId: target.id });
    const second = applyMutation(lockedDocument, { operation: 'mutate-region', seed: 'mutation-seed', selectedNodeId: target.id });
    expect(serializeDocument(first)).toBe(serializeDocument(second));
    expect(first.text.lines).toEqual(lockedDocument.text.lines);
    expect(first.history.at(-1)?.operation).toBe('mutate-region');
  });

  it('compiles the high-level recursive result into plain text without graphical glyph placement', () => {
    const generated = generateQuilt({ subject: 'a city becoming a root system', seed: 'high-level-01', presetId: 'recursive', topologyFamily: 'nested' });
    expect(generated.text.lines).toHaveLength(generated.text.height);
    expect(generated.text.lines.every((line) => [...line].length === generated.text.width)).toBe(true);
    expect(new Set(generated.text.regionMetadata.map((region) => region.bounds.width * region.bounds.height)).size).toBeGreaterThan(2);
    expect(generated.text.nestedQuilts.length).toBeGreaterThan(0);
    expect(generated.text.macroGlyphs.length).toBeGreaterThan(0);
    const svg = documentToSvg(generated);
    expect(svg).toContain('<text');
    expect(svg).not.toContain('<mask');
    expect(svg).not.toContain('<ellipse');
    expect(svg).not.toContain('rotate(');
    expect(svg).toContain('xml:space="preserve"');
    expect(documentToText(generated)).toBe(generated.text.lines.join('\n'));
    expect(generated.text.nestedQuilts[0].document.text.lines.every((line) => [...line].length === generated.text.nestedQuilts[0].document.text.width)).toBe(true);
  });
});
