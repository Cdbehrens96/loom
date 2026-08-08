import type { ArtDirection, CompositionPlan, GenerateInput, GenerationRecord, QuiltMetadata, QuiltDocument, RegionPlan, Seed, TopologyDefinition } from '../domain/types';
import { countSceneNodes } from '../domain/scene';
import { deriveSeed, hashSeed, stableId } from '../utils/seededRandom';
import { getPreset, resolveControls } from './presets';
import { interpretSubject } from './semantics/interpreter';
import { directArt } from './semantics/artDirection';
import { buildGlyphEcology } from './ecology/catalog';
import { generateTopology, type TextTopologyDefinition } from './topologies';
import { buildSemanticRoot } from './semanticScene';
import { compileTextQuilt } from '../compilation/textQuilt';
import { evaluateQuality } from '../quality/critic';
import { buildCompositionDNA } from './composition/dna';
import { expandComposition } from './grammar/expand';
import { populateSurfaceEcology } from './ecology/surface';
import { buildPresentationPalette } from '../rendering/palette';

function titleFor(subject: string, seed: Seed): string {
  const words = subject.replace(/[^a-z0-9 ]/gi, '').split(/\s+/).filter(Boolean).slice(0, 2);
  const title = words.join(' ').toUpperCase();
  return `${title || 'UNTITLED'} · ${hashSeed(seed).toString(16).slice(0, 4)}`.slice(0, 22);
}

function patchnoteFor(field: ReturnType<typeof interpretSubject>, art: ArtDirection): string {
  return `${[field.forces[0], field.transformations[0], field.absences[0]].filter(Boolean).join(' / ')}; ${art.readingPath} remains open.`.split(/\s+/).slice(0, 15).join(' ');
}

function legacyTopologyFromText(textTopology: TextTopologyDefinition): TopologyDefinition {
  const regionPlans: RegionPlan[] = textTopology.regions.map((region) => ({ id: region.id, seed: region.seed, bounds: { x: region.x / textTopology.width, y: region.y / textTopology.height, width: region.width / textTopology.width, height: region.height / textTopology.height }, role: region.role, semanticFocus: region.semanticFocus, areaWeight: (region.width * region.height) / (textTopology.width * textTopology.height), borderMode: region.borderMode }));
  return { family: textTopology.family, name: textTopology.name, description: textTopology.description, regionPlans, relationships: textTopology.relationships.map((relationship) => ({ id: relationship.id, fromId: relationship.fromId, toId: relationship.toId, relation: relationship.relation as 'flow' | 'tension' | 'exchange' | 'echo' | 'threshold' | 'fracture' | 'root', strength: 0.7 })), supportsOverlap: textTopology.supportsOverlap };
}

function compositionFromTopology(topology: TopologyDefinition): CompositionPlan {
  const focal = topology.regionPlans.find((plan) => plan.role === 'dominant' || plan.role === 'monument') ?? topology.regionPlans[0];
  return { topology, focalRegionId: focal.id, voidRegionIds: topology.regionPlans.filter((plan) => plan.role === 'void').map((plan) => plan.id), readingPaths: ['center-outward', 'random access', 'diagonal', topology.family], scaleBands: [{ id: 'monumental', min: 2.5, max: 5, label: 'monumental' }, { id: 'field', min: 0.7, max: 2.2, label: 'field' }, { id: 'residue', min: 0.2, max: 0.65, label: 'residue' }] };
}

export function generateQuilt(input: GenerateInput): QuiltDocument {
  const preset = getPreset(input.presetId);
  const resolvedControls = resolveControls(preset, input.controls);
  const controls = resolvedControls.wordlessMode ? { ...resolvedControls, titleFrequency: 0 } : resolvedControls;
  const depth = Math.max(0, Math.min(6, input.depth ?? controls.recursionDepth));
  const nodeBudget = Math.max(80, input.nodeBudget ?? controls.maxNodeCount);
  const semantic = interpretSubject(input.subject, input.seed);
  const artDirection = directArt(deriveSeed(input.seed, 'direction'), semantic, { ...preset, controls });
  const textTopology = generateTopology({ seed: deriveSeed(input.seed, 'topology'), family: input.topologyFamily ?? preset.topology, controls, semantic });
  const topology = legacyTopologyFromText(textTopology);
  const compositionPlan = compositionFromTopology(topology);
  const dna = buildCompositionDNA(deriveSeed(input.seed, 'composition-dna'), semantic, artDirection, preset.id, controls, input.mutationHint);
  const ecology = buildGlyphEcology(deriveSeed(input.seed, 'ecology'), semantic, artDirection.primarySchool, controls.glyphPaletteSize, controls.emojiMode);
  ecology.palette = buildPresentationPalette(deriveSeed(input.seed, 'palette'), ecology.palette, dna.genome);
  const composition = populateSurfaceEcology(expandComposition({ seed: input.seed, semantic, dna, topology: textTopology, controls, depth, nodeBudget }), deriveSeed(input.seed, 'surface-ecology'), semantic, controls);
  const metadata: QuiltMetadata = { title: titleFor(input.subject, input.seed), subject: input.subject.trim() || 'the Quilt Protocol awakening', patchnote: patchnoteFor(semantic, artDirection), dialect: artDirection.dialect, createdBy: input.createdBy ?? 'local-generator', taxonomy: controls.recursionDepth > 0 ? 'recursive-quilt' : 'classic-quilt' };
  const text = compileTextQuilt({ seed: input.seed, semantic, artDirection, materials: ecology.materials, species: ecology.species, topology: textTopology, controls, depth, nodeBudget, composition, metadata, nestedFactory: generateQuilt });
  const nestedDocuments = new Map(text.nestedQuilts.map((nested) => [nested.id, nested.document]));
  const root = buildSemanticRoot(input.seed, textTopology, text, nestedDocuments);
  const generation: GenerationRecord = { id: stableId(input.seed, 'generation', 0), seed: input.seed, subject: metadata.subject, presetId: preset.id, stageSeeds: { 'art-direction': deriveSeed(input.seed, 'direction'), 'semantic-field': deriveSeed(input.seed, 'semantic-field'), composition: deriveSeed(input.seed, 'topology'), topology: deriveSeed(input.seed, 'topology'), 'composition-dna': deriveSeed(input.seed, 'composition-dna'), 'grammar-expansion': deriveSeed(input.seed, 'grammar-expansion'), 'glyph-ecology': deriveSeed(input.seed, 'ecology'), 'surface-ecology': deriveSeed(input.seed, 'surface-ecology'), 'text-compile': deriveSeed(input.seed, 'text-compile'), 'scene-graph': deriveSeed(input.seed, 'scene-graph'), quality: deriveSeed(input.seed, 'quality') }, sequence: 0 };
  text.generationHistory = [generation];
  const document: QuiltDocument = { schemaVersion: '2.0', id: stableId(input.seed, 'quilt', 0), seed: input.seed, metadata, semanticField: semantic, artDirection, palette: ecology.palette, glyphMaterials: ecology.materials, glyphSpecies: ecology.species, topology, compositionPlan, root, proceduralComposition: composition, text, generation, quality: { overall: 0, scores: { hierarchy: 0, contrast: 0, negativeSpace: 0, variety: 0, recursion: 0, connectivity: 0, silhouette: 0, scaleContrast: 0, rhythm: 0, motifCoherence: 0, structuralIntegrity: 0, detailDistribution: 0, recursiveDiscoverability: 0, inhabitance: 0, materialCoherence: 0, novelty: 0 }, warnings: [], evaluatedNodeCount: countSceneNodes(root) }, history: [generation] };
  document.quality = evaluateQuality(document);
  document.generationManifest = { schemaVersion: '1.0', generatorVersion: 'loom-programs-3', documentId: document.id, seed: document.seed, subject: document.metadata.subject, provenance: document.metadata.createdBy, resolvedControls: controls, genome: dna.genome, structuralSignature: composition.signature, quality: document.quality };
  return document;
}
