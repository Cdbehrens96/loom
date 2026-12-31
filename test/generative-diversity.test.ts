import { describe, expect, it } from 'vitest';
import { generateQuilt } from '../src/generation/generate';
import { fingerprintDistance, structuralFingerprint } from '../src/quality/fingerprint';
import { documentToText, documentToSvg, SVG_CELL_METRICS } from '../src/rendering/svg/exportSvg';

describe('program-space diversity and presentation contracts', () => {
  it('produces a deterministic gallery with materially different programs', () => {
    const documents = Array.from({ length: 20 }, (_, index) => generateQuilt({ subject: 'a garden growing around a mathematical error', seed: `gallery-${index}`, presetId: 'recursive' }));
    const fingerprints = documents.map(structuralFingerprint);
    expect(new Set(documents.map((document) => document.proceduralComposition?.dna.genome.silhouette)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(fingerprints.map((fingerprint) => fingerprint.coarseOccupancy)).size).toBeGreaterThanOrEqual(8);
    expect(fingerprintDistance(fingerprints[0], fingerprints[1])).toBeGreaterThan(0.05);
  });

  it('keeps inversion presentation-only and separates artwork from JSON metadata', () => {
    const document = generateQuilt({ subject: 'rain moving through an archive', seed: 'palette-contract-01', presetId: 'dense' });
    const lines = [...document.text.lines];
    expect(documentToSvg(document)).toContain('fill="#000000"/><g');
    expect(documentToSvg(document, true)).toContain('fill="#ffffff"/><g');
    expect(documentToText(document)).toEqual(lines.join('\n'));
    expect(document.generationManifest?.resolvedControls).toEqual(document.artDirection.controls);
    expect(document.text.lines).toEqual(lines);
  });

  it('uses equal SVG cell-frame margins for several dimensions', () => {
    const document = generateQuilt({ subject: 'nothing survives except the instructions', seed: 'svg-contract-01', presetId: 'sparse' });
    const svg = documentToSvg(document);
    const width = document.text.width * SVG_CELL_METRICS.cellWidth + SVG_CELL_METRICS.framePaddingX * 2;
    const height = document.text.height * SVG_CELL_METRICS.lineHeight + SVG_CELL_METRICS.framePaddingY * 2;
    expect(svg).toContain(`viewBox="0 0 ${width} ${height}"`);
    expect(svg).toContain(`x="${SVG_CELL_METRICS.framePaddingX} `);
    expect(svg).toContain(`y="${SVG_CELL_METRICS.framePaddingY + SVG_CELL_METRICS.ascent}"`);
  });
});
