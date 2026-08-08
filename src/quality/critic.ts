import type { QuiltDocument } from '../domain/types';
import { countSceneNodes } from '../domain/scene';
import { validateSafeText } from '../domain/glyphWidth';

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
  const signature = text.lines.join('\n');
  if (recentDocuments.some((recent) => recent.id !== document.id && recent.text.lines.join('\n') === signature)) warnings.push({ code: 'composition-similarity', severity: 'warning', message: 'This text composition matches a recent output.', advice: 'Change the topology, dialect, or semantic compression before curating it as a variant.' });
  const scores = {
    hierarchy: score(36 + Math.min(34, sizeVariance * 90) + (text.regionMetadata.some((region) => region.bounds.width > text.width * 0.5) ? 20 : 0)),
    contrast: score(42 + Math.min(35, (symbols / totalCells) * 150) + Math.min(20, sizeVariance * 70)),
    negativeSpace: score(spaces / totalCells > 0.12 && spaces / totalCells < 0.7 ? 82 : 52),
    variety: score(38 + Math.min(35, new Set(text.lines).size * 2) + Math.min(24, sizeVariance * 80)),
    recursion: document.artDirection.controls.recursionDepth > 0 ? score(nested.length ? 78 : 44) : 72,
    connectivity: score(35 + Math.min(65, text.relationships.length * 8 + (text.relationships.some((relationship) => relationship.cell) ? 25 : 0))),
  };
  const overall = score(Object.values(scores).reduce((sum, value) => sum + value, 0) / Object.keys(scores).length - warnings.filter((warning) => warning.severity === 'critical').length * 20 - Math.max(0, words - 10) * 0.5);
  return { overall, scores, warnings, evaluatedNodeCount: nodeCount };
}
