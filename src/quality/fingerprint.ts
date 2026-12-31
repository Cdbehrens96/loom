import type { QuiltDocument } from '../domain/types';

export type StructuralFingerprint = {
  coarseOccupancy: string;
  rowProfile: string;
  columnProfile: string;
  massCount: number;
  centroids: string;
  motifHistogram: string;
  recursiveHosts: number;
  grammarProgram: string;
};

function bucket(value: number): number { return Math.max(0, Math.min(9, Math.round(value * 9))); }

export function structuralFingerprint(document: Pick<QuiltDocument, 'text' | 'proceduralComposition'>): StructuralFingerprint {
  const text = document.text;
  const coarseWidth = 8; const coarseHeight = 6;
  const coarse = Array.from({ length: coarseHeight }, (_, row) => Array.from({ length: coarseWidth }, (_, column) => {
    const startX = Math.floor(column * text.width / coarseWidth); const endX = Math.max(startX + 1, Math.floor((column + 1) * text.width / coarseWidth));
    const startY = Math.floor(row * text.height / coarseHeight); const endY = Math.max(startY + 1, Math.floor((row + 1) * text.height / coarseHeight));
    let occupied = 0; let total = 0;
    for (let y = startY; y < endY; y += 1) for (let x = startX; x < endX; x += 1) { total += 1; if (text.lines[y]?.[x] !== ' ') occupied += 1; }
    return bucket(occupied / Math.max(1, total));
  }).join('')).join('/');
  const rowProfile = text.lines.map((line) => bucket([...line].filter((glyph) => glyph !== ' ').length / Math.max(1, text.width))).join('');
  const columnProfile = Array.from({ length: text.width }, (_, x) => bucket(text.lines.filter((line) => line[x] !== ' ').length / Math.max(1, text.height))).join('');
  const composition = document.proceduralComposition;
  const masses = composition?.nodes.filter((node) => node.kind === 'mass') ?? [];
  const centroids = masses.map((node) => `${bucket((node.bounds.x + node.bounds.width / 2) / text.width)}:${bucket((node.bounds.y + node.bounds.height / 2) / text.height)}:${bucket(node.bounds.width / text.width)}:${bucket(node.bounds.height / text.height)}`).join('|');
  const motifHistogram = [...new Set(composition?.nodes.map((node) => node.motifFamily).filter(Boolean) ?? [])].sort().map((family) => `${family}:${composition?.nodes.filter((node) => node.motifFamily === family).length ?? 0}`).join(',');
  return { coarseOccupancy: coarse, rowProfile, columnProfile, massCount: masses.length, centroids, motifHistogram, recursiveHosts: composition?.nodes.filter((node) => node.kind === 'subscene').length ?? 0, grammarProgram: composition ? `${composition.dna.primaryGrammar}/${composition.dna.genome.silhouette}/${composition.dna.genome.spatialGrowth}/${composition.dna.genome.subdivision}/${composition.dna.genome.voidSystem}` : '' };
}

export function fingerprintDistance(left: StructuralFingerprint, right: StructuralFingerprint): number {
  const fields: Array<keyof StructuralFingerprint> = ['coarseOccupancy', 'rowProfile', 'columnProfile', 'centroids', 'motifHistogram', 'grammarProgram'];
  let distance = left.massCount === right.massCount ? 0 : 1;
  distance += left.recursiveHosts === right.recursiveHosts ? 0 : 0.5;
  for (const field of fields) {
    const a = String(left[field]); const b = String(right[field]); const length = Math.max(a.length, b.length, 1);
    let different = Math.abs(a.length - b.length);
    for (let index = 0; index < Math.min(a.length, b.length); index += 1) if (a[index] !== b[index]) different += 1;
    distance += different / length;
  }
  return distance / (fields.length + 1.5);
}
