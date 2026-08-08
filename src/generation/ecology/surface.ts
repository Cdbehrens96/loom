import type { AttachmentAnchor, CompositionMaterial, ProceduralComposition, ProceduralNode, Seed } from '../../domain/types';
import type { GenerationControls } from '../../domain/types';
import type { SemanticField } from '../../domain/types';
import { deriveSeed, SeededRandom, stableId } from '../../utils/seededRandom';
import { MOTIF_LIBRARY, motifDefinition } from '../motifs/library';

function clampBounds(parent: ProceduralNode['bounds'], width: number, height: number, anchor: AttachmentAnchor, variant: 'micro' | 'small' | 'medium' | 'large', seed: Seed): ProceduralNode['bounds'] {
  const random = new SeededRandom(deriveSeed(seed, `motif-size:${anchor}:${variant}`));
  const widthFactor = variant === 'large' ? random.range(0.42, 0.78) : variant === 'medium' ? random.range(0.24, 0.48) : variant === 'small' ? random.range(0.12, 0.3) : random.range(0.05, 0.16);
  const heightFactor = variant === 'large' ? random.range(0.38, 0.72) : variant === 'medium' ? random.range(0.22, 0.46) : variant === 'small' ? random.range(0.12, 0.32) : random.range(0.08, 0.2);
  const targetWidth = Math.max(1, Math.min(parent.width, Math.round(parent.width * widthFactor)));
  const targetHeight = Math.max(1, Math.min(parent.height, Math.round(parent.height * heightFactor)));
  const offset = random.int(0, 3);
  const x = anchor === 'left' ? parent.x : anchor === 'right' ? parent.x + parent.width - targetWidth : parent.x + Math.max(0, Math.floor((parent.width - targetWidth) / 2)) + (anchor === 'corner' ? offset : 0);
  const y = anchor === 'top' ? parent.y : anchor === 'bottom' || anchor === 'base' || anchor === 'platform' || anchor === 'ledge' ? parent.y + parent.height - targetHeight : parent.y + Math.max(0, Math.floor((parent.height - targetHeight) / 2)) + (anchor === 'corner' ? offset : 0);
  return { x: Math.max(0, Math.min(width - targetWidth, x)), y: Math.max(0, Math.min(height - targetHeight, y)), width: targetWidth, height: targetHeight };
}

function compatibleFamilies(material: CompositionMaterial, families: string[]): string[] {
  const compatible = MOTIF_LIBRARY.filter((definition) => definition.materials.includes(material)).map((definition) => definition.family);
  return families.filter((family) => compatible.includes(family)).concat(compatible.filter((family) => !families.includes(family)).slice(0, 4));
}

function addDecorator(composition: ProceduralComposition, source: ProceduralNode, family: string, variant: 'micro' | 'small' | 'medium' | 'large', anchor: AttachmentAnchor, index: number, kind: ProceduralNode['kind'] = 'motif'): ProceduralNode | undefined {
  if (composition.nodes.length >= composition.budgets.nodes || index >= composition.budgets.decorators) return undefined;
  const bounds = clampBounds(source.bounds, Math.max(1, composition.nodes.find((node) => node.kind === 'composition')?.bounds.width ?? 1), Math.max(1, composition.nodes.find((node) => node.kind === 'composition')?.bounds.height ?? 1), anchor, variant, source.seed);
  const definition = motifDefinition(family);
  const node: ProceduralNode = { id: stableId(source.seed, `ecology-${family}`, index), seed: deriveSeed(source.seed, `ecology:${family}:${index}`), kind, role: family, depth: source.depth + 1, scale: kind === 'habitat' ? 'micro' : variant === 'large' || variant === 'medium' ? 'motif' : 'micro', bounds, minimum: definition.minimum, parentId: source.id, material: source.material, motifFamily: family, motifVariant: variant, attachment: anchor, anchors: { [anchor]: { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y + Math.floor(bounds.height / 2) } }, visualWeight: kind === 'habitat' ? 0.42 : variant === 'large' ? 0.5 : 0.34, density: composition.dna.densityProfile.motif, repetition: { count: 1, interval: 2 + index % 3, interruption: composition.dna.densityProfile.void, phase: index % 4 }, localDialect: source.localDialect, tags: [`attached:${anchor}`, kind === 'habitat' ? 'supported inhabitant' : 'surface ecology'] };
  composition.nodes.push(node);
  return node;
}

export function populateSurfaceEcology(composition: ProceduralComposition, seed: Seed, semantic: SemanticField, controls: GenerationControls): ProceduralComposition {
  const next: ProceduralComposition = { ...composition, nodes: [...composition.nodes], relationships: [...composition.relationships], history: [...composition.history], passes: [...composition.passes, 'motif-population', 'surface-ecology', 'habitation', 'atmosphere'] };
  const structures = next.nodes.filter((node) => node.kind === 'structure' || node.kind === 'segment');
  let decoratorIndex = 0;
  structures.forEach((structure, structureIndex) => {
    const random = new SeededRandom(deriveSeed(seed, `surface:${structure.id}`));
    const families = compatibleFamilies(structure.material, next.dna.motifFamilies);
    const countRandom = new SeededRandom(deriveSeed(structure.seed, 'motif-count'));
    const count = Math.min(8, Math.max(1, Math.floor(structure.bounds.width / 7) + (structure.bounds.height > 8 ? 1 : 0) + (countRandom.bool(composition.dna.genome.motifEcology === 'colonizing' ? 0.62 : 0.22) ? 1 : 0)));
    for (let index = 0; index < count; index += 1) {
      if (!families.length || decoratorIndex >= next.budgets.decorators) break;
      const family = families[(structureIndex + index + random.int(0, families.length - 1)) % families.length];
      const definition = motifDefinition(family);
      const variant = structure.bounds.width >= 24 && structure.bounds.height >= 10 && index === 0 && next.dna.genome.motifEcology === 'nested' ? 'large' : structure.bounds.width >= 16 && structure.bounds.height >= 7 && index === 0 ? 'medium' : structure.bounds.width >= 8 ? 'small' : 'micro';
      const anchor = definition.preferredAnchors[(index + structureIndex) % definition.preferredAnchors.length] ?? 'interior';
      if (structure.bounds.width >= definition.minimum.width && structure.bounds.height >= definition.minimum.height) addDecorator(next, structure, family, variant, anchor, decoratorIndex++, 'motif');
      if (variant === 'large' && structure.bounds.width >= 18 && structure.bounds.height >= 8 && decoratorIndex < next.budgets.decorators) {
        const nestedFamily = compatibleFamilies(structure.material, next.dna.motifFamilies).find((candidate) => candidate !== family);
        if (nestedFamily) addDecorator(next, structure, nestedFamily, 'small', 'interior', decoratorIndex++, 'surface');
      }
    }
    if (next.dna.occupationMode !== 'quiet' && structure.bounds.width >= 5 && structure.bounds.height >= 6 && (structureIndex + random.next()) < structures.length * 0.72) {
      const family = next.dna.occupationMode === 'signal-traffic' || next.dna.occupationMode === 'working' ? 'figure' : next.dna.occupationMode === 'pilgrimage' ? 'pilgrim' : next.dna.occupationMode === 'swarm' ? 'colony' : 'figure';
      addDecorator(next, structure, family, 'micro', 'platform', decoratorIndex++, 'habitat');
    }
    if ((next.dna.historyProfile === 'weathered' || next.dna.historyProfile === 'ruined' || next.dna.historyProfile === 'buried') && structure.bounds.width >= 5 && random.bool(0.58)) {
      addDecorator(next, structure, next.dna.historyProfile === 'ruined' ? 'scar' : 'crack', 'small', 'exterior', decoratorIndex++, 'surface');
    }
  });
  const root = next.nodes.find((node) => node.kind === 'composition');
  if (root && next.dna.atmosphericProfile !== 'clear') {
    const voids = next.nodes.filter((node) => node.kind === 'void');
    const fields = voids.length ? voids : [root];
    fields.slice(0, 4).forEach((field, index) => {
      if (next.nodes.length >= next.budgets.nodes) return;
      next.nodes.push({ id: stableId(seed, 'atmosphere', index), seed: deriveSeed(seed, `atmosphere:${index}`), kind: 'atmosphere', role: next.dna.atmosphericProfile, depth: 1, scale: 'residue', bounds: field.bounds, minimum: { width: 1, height: 1 }, parentId: field.id, material: next.dna.atmosphericProfile === 'rain' ? 'water' : next.dna.atmosphericProfile === 'static' || next.dna.atmosphericProfile === 'sparks' ? 'signal' : 'sediment', anchors: {}, visualWeight: 0.14, density: next.dna.densityProfile.atmosphere, repetition: { count: Math.max(2, Math.floor(field.bounds.width * field.bounds.height * 0.025)), interval: 3, interruption: 0.82, phase: index }, tags: ['subordinate atmosphere', semantic.motifs[index % semantic.motifs.length] ?? 'distance'] });
    });
  }
  next.signature = next.nodes.map((node) => `${node.kind}:${node.role}:${node.bounds.x},${node.bounds.y},${node.bounds.width},${node.bounds.height}:${node.material}:${node.motifFamily ?? ''}`).join('|');
  return next;
}
