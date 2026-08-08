import type { QuiltDocument } from '../domain/types';
import { countSceneNodes } from '../domain/scene';
import { validateSafeText } from '../domain/glyphWidth';
import { fingerprintDistance, structuralFingerprint } from './fingerprint';

function score(value: number): number { return Math.round(Math.max(0, Math.min(100, value))); }
const BORDER_GLYPHS = new Set('─│┌┐└┘├┤┬┴┼╭╮╰╯═║╬·');

export function evaluateQuality(document: QuiltDocument, recentDocuments: QuiltDocument[] = []): QuiltDocument['quality'] {
  const text = document.text;
  const totalCells = Math.max(1, text.width * text.height);
  const spaces = text.lines.reduce((sum, line) => sum + [...line].filter((glyph) => glyph === ' ').length, 0);
  const symbols = text.lines.reduce((sum, line) => sum + [...line].filter((glyph) => /[^a-z0-9 #]/i.test(glyph)).length, 0);
  const words = text.lines.reduce((sum, line) => sum + (line.match(/[A-Z]{2,}/g)?.length ?? 0), 0);
  const nonEmptyRegions = text.regionMetadata.filter((region) => region.bounds.width > 2 && region.bounds.height > 2);
  const sizes = nonEmptyRegions.map((region) => region.bounds.width * region.bounds.height);
  const averageSize = sizes.reduce((sum, size) => sum + size, 0) / Math.max(1, sizes.length);
  const sizeVariance = Math.sqrt(sizes.reduce((sum, size) => sum + (size - averageSize) ** 2, 0) / Math.max(1, sizes.length)) / Math.max(1, averageSize);
  const rowDensities = text.lines.map((line) => [...line].filter((glyph) => glyph !== ' ').length / Math.max(1, text.width));
  const averageDensity = rowDensities.reduce((sum, density) => sum + density, 0) / Math.max(1, rowDensities.length);
  const densityVariance = Math.sqrt(rowDensities.reduce((sum, density) => sum + (density - averageDensity) ** 2, 0) / Math.max(1, rowDensities.length));
  const borderCount = text.lines.reduce((sum, line) => sum + [...line].filter((glyph) => BORDER_GLYPHS.has(glyph)).length, 0);
  const focalRegion = text.regionMetadata.find((region) => region.semanticRole === 'dominant' || region.semanticRole === 'monument');
  const duplicateTitles = text.regionMetadata.filter((region, index) => region.title && text.regionMetadata.findIndex((candidate) => candidate.title === region.title) !== index).length;
  const visibleRelationships = text.relationships.filter((relationship) => relationship.cell && relationship.cell.x >= 0 && relationship.cell.y >= 0 && relationship.cell.x < text.width && relationship.cell.y < text.height);
  const nodeCount = countSceneNodes(document.root);
  const nested = text.nestedQuilts;
  const repeatedLines = text.lines.filter((line, index) => line.trim() && text.lines.indexOf(line) !== index).length;
  const warnings: QuiltDocument['quality']['warnings'] = [];
  if (text.lines.some((line) => [...line].length !== text.width)) warnings.push({ code: 'broken-character-alignment', severity: 'critical', message: 'One or more rows do not match the declared character width.', advice: 'Recompile the text matrix before rendering or exporting.' });
  const unsafe = [...new Set(text.lines.flatMap((line) => validateSafeText(line, document.artDirection.controls.emojiMode)))];
  if (unsafe.length) warnings.push({ code: 'unsafe-width-glyphs', severity: 'warning', message: `The dialect contains ${unsafe.length} glyphs outside the curated width allowlist.`, advice: 'Replace them with predictable ASCII or box-drawing material.' });
  if (sizeVariance < 0.2) warnings.push({ code: 'excessive-uniformity', severity: 'warning', message: 'Panel areas are converging on one repeated measure.', advice: 'Vary spans or let one field consume the expected area of several.' });
  if (!focalRegion || focalRegion.bounds.width * focalRegion.bounds.height < totalCells * 0.12) warnings.push({ code: 'weak-focal-hierarchy', severity: 'warning', message: 'No panel establishes a readable focal hierarchy.', advice: 'Give one region more textual territory or a stronger macro/motif.' });
  if (spaces / totalCells > 0.72) warnings.push({ code: 'excessive-emptiness', severity: 'warning', message: 'Silence occupies most of the declared text field.', advice: 'Keep voids intentional, but let the Quilt occupy its textual bounds.' });
  if (spaces / totalCells < 0.08) warnings.push({ code: 'insufficient-negative-space', severity: 'info', message: 'The composition has little typographic breathing room.', advice: 'Open a border or preserve a small region of silence.' });
  if (densityVariance < 0.035 && averageDensity > 0.12) warnings.push({ code: 'uniform-density', severity: 'warning', message: 'Rows carry nearly the same mark density from edge to edge.', advice: 'Let a panel breathe, compress a band, or interrupt a motif.' });
  if (borderCount / totalCells > 0.24) warnings.push({ code: 'excessive-border-density', severity: 'warning', message: 'Borders are competing with the internal text rhythm.', advice: 'Open shared walls and reserve full frames for structural emphasis.' });
  const malformedBorders = text.regionMetadata.filter((region) => region.borderMode !== 'none' && (region.bounds.width < 2 || region.bounds.height < 2 || region.bounds.x < 0 || region.bounds.y < 0 || region.bounds.x + region.bounds.width > text.width || region.bounds.y + region.bounds.height > text.height));
  if (malformedBorders.length) warnings.push({ code: 'malformed-borders', severity: 'critical', message: `${malformedBorders.length} bordered panel bounds cannot resolve to a valid character frame.`, advice: 'Recompile the affected panel using integer bounds before exporting.' });
  if (text.regionMetadata.filter((region) => region.title).length > Math.ceil(nonEmptyRegions.length * 0.7)) warnings.push({ code: 'excessive-prose', severity: 'warning', message: 'Titles are beginning to explain every region.', advice: 'Remove labels where rhythm and adjacency already communicate.' });
  if (duplicateTitles) warnings.push({ code: 'repeated-panel-titles', severity: 'warning', message: 'Panel titles are repeating instead of distinguishing semantic fields.', advice: 'Keep a motif, but vary the short title or remove it.' });
  if (repeatedLines > Math.max(2, Math.floor(text.height * 0.18))) warnings.push({ code: 'identical-panel-content', severity: 'warning', message: 'Repeated rows are flattening the composition into a single rhythm.', advice: 'Keep motif repetition, but vary density, interruption, or semantic focus.' });
  if (symbols / totalCells < 0.015) warnings.push({ code: 'insufficient-contrast', severity: 'info', message: 'The composition has little symbolic contrast against its text field.', advice: 'Introduce a restrained focus glyph or a stronger density transition.' });
  if (symbols / totalCells > 0.42 && words < 2) warnings.push({ code: 'symbols-without-semantics', severity: 'warning', message: 'Marks dominate without enough semantic anchors.', advice: 'Add one or two concise fragments, titles, or meaningful transitions.' });
  if (!text.relationships.length || !visibleRelationships.length) warnings.push({ code: 'no-semantic-relationships', severity: 'warning', message: 'The fields have no visible transition or bridge.', advice: 'Add a meaningful arrow, relation glyph, shared wall, or continuation.' });
  if (nested.some((entry) => entry.document.text.width < 14 || entry.document.text.height < 6)) warnings.push({ code: 'nested-too-small', severity: 'warning', message: 'A nested Quilt is too small to interpret as text.', advice: 'Fit less structure, crop carefully, or regenerate it for a larger panel.' });
  if (nested.length && nested.every((entry) => entry.bounds.width < 18 || entry.bounds.height < 7)) warnings.push({ code: 'invisible-recursion', severity: 'warning', message: 'Recursion exists but does not read as a discoverable textual layer.', advice: 'Give semantic zoom enough rectangular room to be legible.' });
  if (document.artDirection.controls.emojiMode && [...text.lines.join('')].filter((glyph) => glyph.codePointAt(0)! > 0x1f000).length > 8) warnings.push({ code: 'excessive-emoji', severity: 'warning', message: 'Emoji are overwhelming the restrained dialect.', advice: 'Use emoji as occasional accents rather than structural material.' });
  const patchnoteWords = document.metadata.patchnote.split(/\s+/).filter(Boolean).length;
  if (patchnoteWords > 15 || patchnoteWords < 3) warnings.push({ code: 'weak-patchnote', severity: 'warning', message: 'The Patchnote is not carrying a concise thesis.', advice: 'Compress the motion of the work to approximately fifteen meaningful words.' });
  if (nodeCount > document.artDirection.controls.maxNodeCount) warnings.push({ code: 'excessive-node-count', severity: 'warning', message: `The semantic provenance graph contains ${nodeCount} nodes beyond its configured budget.`, advice: 'Reduce recursive structure before expanding the composition further.' });
  const composition = document.proceduralComposition;
  const proceduralNodes = composition?.nodes ?? [];
  const structures = proceduralNodes.filter((node) => node.kind === 'structure' || node.kind === 'mass');
  const motifNodes = proceduralNodes.filter((node) => node.kind === 'motif' || node.kind === 'surface');
  const habitatNodes = proceduralNodes.filter((node) => node.kind === 'habitat');
  const occupiedColumns = Array.from({ length: text.width }, (_, x) => text.lines.some((line) => line[x] !== ' '));
  const occupiedRows = text.lines.map((line) => line.trim().length > 0);
  const contourVariation = Math.abs(occupiedColumns.filter(Boolean).length / Math.max(1, text.width) - occupiedRows.filter(Boolean).length / Math.max(1, text.height));
  const silhouette = composition ? score(48 + Math.min(30, structures.length * 4) + Math.min(16, contourVariation * 100) + (spaces / totalCells > 0.08 ? 8 : 0)) : score(50 + sizeVariance * 30);
  const scales = composition ? ['macro', 'meso', 'motif', 'micro', 'residue'].map((scale) => proceduralNodes.filter((node) => node.scale === scale).length) : [];
  const occupiedScaleBands = scales.filter((count) => count > 0).length;
  const scaleContrast = composition ? score(34 + occupiedScaleBands * 13 + Math.min(18, (Math.max(...scales, 1) / Math.max(1, Math.min(...scales.filter(Boolean), 1))) * 2)) : score(45 + sizeVariance * 30);
  const motifFamilies = new Set(motifNodes.map((node) => node.motifFamily).filter(Boolean));
  const motifCoherence = composition ? score(motifNodes.length === 0 ? 36 : 52 + Math.min(28, motifFamilies.size * 5) - Math.max(0, motifNodes.length - motifFamilies.size * 5) * 1.4) : 48;
  const structuralIntegrity = composition ? score(38 + Math.min(32, (composition.relationships.length / Math.max(1, structures.length)) * 55) + Math.min(24, structures.filter((node) => node.parentId).length * 2)) : score(45 + visibleRelationships.length * 5);
  const detailDistribution = composition ? score(32 + Math.min(40, scales.filter((count) => count > 0).length * 13) + Math.min(22, motifNodes.length * 1.2) - Math.max(0, motifNodes.length - structures.length * 5) * 0.5) : 48;
  const recursiveDiscoverability = composition ? score(document.artDirection.controls.recursionDepth <= 0 ? 72 : nested.some((entry) => entry.bounds.width >= 16 && entry.bounds.height >= 7) ? 86 : 42) : score(nested.length ? 78 : 44);
  const inhabitance = composition ? score(document.artDirection.controls.wordlessMode ? 46 + Math.min(40, habitatNodes.length * 8) : 50 + Math.min(35, habitatNodes.length * 7)) : score(45 + nested.length * 5);
  const materials = new Set(proceduralNodes.map((node) => node.material));
  const materialCoherence = composition ? score(62 + Math.min(24, materials.size * 5) - Math.max(0, materials.size - 5) * 6) : 50;
  const novelty = composition ? score(42 + Math.min(34, new Set(proceduralNodes.map((node) => `${node.kind}:${node.bounds.width}x${node.bounds.height}`)).size * 1.6) + Math.min(20, motifFamilies.size * 4)) : score(45 + new Set(text.lines).size * 2);
  const currentFingerprint = structuralFingerprint(document);
  const nearestRecent = recentDocuments.filter((recent) => recent.id !== document.id).map((recent) => fingerprintDistance(currentFingerprint, structuralFingerprint(recent))).sort((a, b) => a - b)[0];
  const noveltyFromGallery = nearestRecent === undefined ? novelty : score(Math.min(100, nearestRecent * 132));
  const rectangularity = composition ? composition.nodes.filter((node) => (node.kind === 'mass' || node.kind === 'structure') && (node.bounds.width <= 4 || node.bounds.height <= 3)).length / Math.max(1, structures.length) : 0;
  if (rectangularity > 0.72 && structures.length > 4) warnings.push({ code: 'over-rectangularity', severity: 'info', message: 'Many structural decisions resolve to small repeated rectangles.', advice: 'Prefer a growth, cavity, or void-first program for the next candidate.' });
  if (composition && composition.dna.genome.exceptionalEvents.length === 0) warnings.push({ code: 'no-exception-event', severity: 'info', message: 'This program has no deliberate rule-breaking event.', advice: 'Reserve a bounded surprise budget for one meaningful violation.' });
  if (composition && silhouette < 55) warnings.push({ code: 'weak-silhouette', severity: 'warning', message: 'The outer contour is not establishing a strong world-scale reading.', advice: 'Emphasize one dominant mass and preserve a deliberate exterior void.' });
  if (composition && occupiedScaleBands < 3) warnings.push({ code: 'same-scale-everywhere', severity: 'warning', message: 'The procedural graph is concentrating too much activity in one scale band.', advice: 'Reserve room for meso structures, attached motifs, and sparse micro-events.' });
  if (composition && motifNodes.length > Math.max(18, structures.length * 7)) warnings.push({ code: 'motif-spam', severity: 'warning', message: 'Surface ecology is beginning to overwhelm the structural substrate.', advice: 'Thin repeated motifs and keep the most meaningful attachments.' });
  if (composition && composition.relationships.length < Math.max(1, structures.length - 1)) warnings.push({ code: 'disconnected-major-masses', severity: 'warning', message: 'Some major structures do not have a readable procedural relationship.', advice: 'Add a compatible path, bridge, root, or signal chain before adding more residue.' });
  if (composition && habitatNodes.some((node) => !node.tags.some((tag) => tag.includes('supported')))) warnings.push({ code: 'unsupported-inhabitants', severity: 'warning', message: 'An inhabitant lacks an explicit support or habitat predicate.', advice: 'Place figures on platforms, in cavities, or beside a semantic path.' });
  const signature = text.lines.join('\n');
  if (recentDocuments.some((recent) => recent.id !== document.id && recent.text.lines.join('\n') === signature)) warnings.push({ code: 'composition-similarity', severity: 'warning', message: 'This text composition matches a recent output.', advice: 'Change the topology, dialect, or semantic compression before curating it as a variant.' });
  const scores = {
    hierarchy: score(36 + Math.min(34, sizeVariance * 90) + (text.regionMetadata.some((region) => region.bounds.width > text.width * 0.5) ? 20 : 0)),
    contrast: score(42 + Math.min(35, (symbols / totalCells) * 150) + Math.min(20, sizeVariance * 70)),
    negativeSpace: score(spaces / totalCells > 0.12 && spaces / totalCells < 0.7 ? 82 : 52),
    variety: score(38 + Math.min(35, new Set(text.lines).size * 2) + Math.min(24, sizeVariance * 80)),
    recursion: document.artDirection.controls.recursionDepth > 0 ? score(nested.length ? 78 : 44) : 72,
    connectivity: score(35 + Math.min(65, text.relationships.length * 8 + (text.relationships.some((relationship) => relationship.cell) ? 25 : 0))),
    silhouette,
    scaleContrast,
    rhythm: score(42 + Math.min(38, densityVariance * 180) + Math.min(18, new Set(text.lines.map((line) => line.replace(/[^\s]/g, '#'))).size * 2)),
    motifCoherence,
    structuralIntegrity,
    detailDistribution,
    recursiveDiscoverability,
    inhabitance,
    materialCoherence,
    novelty: noveltyFromGallery,
  };
  const overall = score(Object.values(scores).reduce((sum, value) => sum + value, 0) / Object.keys(scores).length - warnings.filter((warning) => warning.severity === 'critical').length * 20 - Math.max(0, words - 10) * 0.5);
  const technical = score(100 - warnings.filter((warning) => warning.severity === 'critical').length * 45 - warnings.filter((warning) => warning.code.includes('alignment') || warning.code.includes('unsafe')).length * 18);
  const aesthetic = score((overall * 0.42) + (scores.hierarchy * 0.12) + (scores.silhouette * 0.12) + (scores.scaleContrast * 0.1) + (scores.rhythm * 0.08) + (scores.negativeSpace * 0.08) + (scores.detailDistribution * 0.08));
  return { overall, scores, warnings, evaluatedNodeCount: nodeCount, dimensions: { technical, aesthetic, novelty: noveltyFromGallery } };
}
