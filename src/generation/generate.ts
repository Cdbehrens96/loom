import { printStyleForSeed, type PrintStyle } from '../domain/printStyle';
import type {
  CompositionPlan,
  GenerateInput,
  GenerationRecord,
  QuiltMetadata,
  QuiltDocument,
  RegionPlan,
  Seed,
  TopologyDefinition,
} from '../domain/types';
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
import { fitDrawing, inscribe } from './modelDrawing';
import { renderLayers } from './layers';
import { quiltSize } from '../domain/format';

function titleFor(subject: string, seed: Seed): string {
  const words = subject
    .replace(/[^a-z0-9 ]/gi, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  const title = words.join(' ').toUpperCase();
  return `${title || 'UNTITLED'} · ${hashSeed(seed).toString(16).slice(0, 4)}`.slice(0, 22);
}

function patchnoteFor(field: ReturnType<typeof interpretSubject>): string {
  return `${[field.forces[0], field.transformations[0], field.absences[0]].filter(Boolean).join(' / ')}`
    .split(/\s+/)
    .slice(0, 15)
    .join(' ');
}

function legacyTopologyFromText(textTopology: TextTopologyDefinition): TopologyDefinition {
  const regionPlans: RegionPlan[] = textTopology.regions.map((region) => ({
    id: region.id,
    seed: region.seed,
    bounds: {
      x: region.x / textTopology.width,
      y: region.y / textTopology.height,
      width: region.width / textTopology.width,
      height: region.height / textTopology.height,
    },
    role: region.role,
    semanticFocus: region.semanticFocus,
    areaWeight: (region.width * region.height) / (textTopology.width * textTopology.height),
    borderMode: region.borderMode,
  }));
  return {
    family: textTopology.family,
    name: textTopology.name,
    description: textTopology.description,
    regionPlans,
    relationships: textTopology.relationships.map((relationship) => ({
      id: relationship.id,
      fromId: relationship.fromId,
      toId: relationship.toId,
      relation: relationship.relation as
        'flow' | 'tension' | 'exchange' | 'echo' | 'threshold' | 'fracture' | 'root',
      strength: 0.7,
    })),
    supportsOverlap: textTopology.supportsOverlap,
  };
}

function compositionFromTopology(topology: TopologyDefinition): CompositionPlan {
  const focal =
    topology.regionPlans.find((plan) => plan.role === 'dominant' || plan.role === 'monument') ??
    topology.regionPlans[0];
  return {
    topology,
    focalRegionId: focal.id,
    voidRegionIds: topology.regionPlans.filter((plan) => plan.role === 'void').map((plan) => plan.id),
    readingPaths: ['center-outward', 'random access', 'diagonal', topology.family],
    scaleBands: [
      { id: 'monumental', min: 2.5, max: 5, label: 'monumental' },
      { id: 'field', min: 0.7, max: 2.2, label: 'field' },
      { id: 'residue', min: 0.2, max: 0.65, label: 'residue' },
    ],
  };
}

export function generateQuilt(input: GenerateInput): QuiltDocument {
  const document = compose({ ...input, controls: { ...input.controls, ...quiltSize(input.resolution) } });
  if (input.resolution && document.generationManifest) document.generationManifest.resolution = document.text.width;
  return document;
}

export function modelQuilt(
  seed: string,
  subject: string,
  drawing: string,
  model: string,
  wordless: boolean,
  layered = false,
  style?: PrintStyle,
) {
  const lines = layered
    ? inscribe(renderLayers(drawing, seed).lines, seed, wordless)
    : fitDrawing(drawing, seed, wordless);
  return composedQuilt(seed, subject, lines, wordless, {
    id: model,
    iterations: layered ? 2 : 1,
    operationPlan: layered ? drawing : undefined,
    style: layered ? (style ?? printStyleForSeed(seed)) : undefined,
  });
}

type ModelRecord = NonNullable<QuiltDocument['generationManifest']>['model'];

export function composedQuilt(
  seed: string,
  subject: string,
  lines: string[],
  wordless: boolean,
  model?: ModelRecord,
  referenceId?: string,
  localStyle?: PrintStyle,
) {
  return compose(
    {
      seed,
      subject,
      controls: {
        canvasWidth: lines[0].length,
        canvasHeight: lines.length,
        recursionDepth: 0,
        wordlessMode: wordless,
      },
    },
    { lines, model, referenceId, localStyle },
  );
}

function compose(
  input: GenerateInput,
  generated?: { lines: string[]; model?: ModelRecord; referenceId?: string; localStyle?: PrintStyle },
): QuiltDocument {
  const preset = getPreset(input.presetId);
  const resolvedControls = resolveControls(preset, input.controls);
  const controls = { ...resolvedControls, titleFrequency: 0, emojiMode: false };
  const depth = Math.max(0, Math.min(6, input.depth ?? controls.recursionDepth));
  const nodeBudget = Math.max(80, input.nodeBudget ?? controls.maxNodeCount);
  const semantic = interpretSubject(input.subject, input.seed);
  const artDirection = directArt(deriveSeed(input.seed, 'direction'), semantic, { ...preset, controls });
  const { canvasWidth: width, canvasHeight: height } = controls;
  const regionId = stableId(input.seed, 'field');
  const region = {
    id: regionId,
    seed: input.seed,
    x: 0,
    y: 0,
    width,
    height,
    role: 'dominant' as const,
    semanticFocus: input.subject,
    borderMode: 'none' as const,
    span: { columns: 1, rows: 1 },
    areaWeight: width * height,
  };
  const textTopology: TextTopologyDefinition = generated
    ? {
        colony: false,
        family: 'dominant-field',
        name: 'freeform',
        description: 'Freeform',
        width,
        height,
        regions: [region],
        regionPlans: [region],
        relationships: [],
        supportsOverlap: false,
      }
    : generateTopology({
        seed: deriveSeed(input.seed, 'topology'),
        family: input.topologyFamily ?? preset.topology,
        controls,
        semantic,
      });
  const ecology = buildGlyphEcology(
    deriveSeed(input.seed, 'ecology'),
    semantic,
    artDirection.primarySchool,
    controls.glyphPaletteSize,
    controls.emojiMode,
  );
  const composition = !generated
    ? expandComposition(
        input.seed,
        semantic,
        buildCompositionDNA(
          deriveSeed(input.seed, 'composition-dna'),
          semantic,
          artDirection,
          preset.id,
          controls,
          input.mutationHint,
        ),
        textTopology,
        nodeBudget,
        depth,
      )
    : undefined;
  const topology = legacyTopologyFromText(textTopology);
  const compositionPlan = compositionFromTopology(topology);
  const metadata: QuiltMetadata = {
    title: generated?.model ? input.subject : titleFor(input.subject, input.seed),
    subject: input.subject.trim() || 'Untitled',
    patchnote: generated ? '' : patchnoteFor(semantic),
    dialect: artDirection.dialect,
    createdBy: generated?.referenceId
      ? 'mutation'
      : generated?.model
        ? 'model-extreme'
        : (input.createdBy ?? 'local-generator'),
    taxonomy: composition?.nodes.some((node) => node.kind === 'subscene')
      ? 'recursive-quilt'
      : 'classic-quilt',
  };
  const text: QuiltDocument['text'] = generated
    ? {
        schemaVersion: '2.0',
        id: stableId(input.seed, 'text-document'),
        generationSeed: input.seed,
        width,
        height,
        lines: generated.lines,
        semanticField: semantic,
        glyphDialect: 'monochrome',
        regionMetadata: [
          {
            id: regionId,
            bounds: { x: 0, y: 0, width, height },
            semanticRole: 'dominant',
            borderMode: 'none',
            localLines: generated.lines,
          },
        ],
        relationships: [],
        nestedQuilts: [],
        macroGlyphs: [],
        generationHistory: [],
      }
    : compileTextQuilt({
        seed: input.seed,
        semantic,
        artDirection,
        topology: textTopology,
        composition: composition!,
        nestedFactory: compose,
      });
  const root = buildSemanticRoot(input.seed, textTopology, text);
  const generation: GenerationRecord = {
    id: stableId(input.seed, 'generation', 0),
    seed: input.seed,
    subject: metadata.subject,
    presetId: generated?.referenceId
      ? 'variation'
      : generated?.model
        ? 'openai'
        : generated?.localStyle
          ? 'local-print'
          : preset.id,
    stageSeeds: generated
      ? { drawing: input.seed }
      : {
          'art-direction': deriveSeed(input.seed, 'direction'),
          'semantic-field': deriveSeed(input.seed, 'semantic-field'),
          composition: deriveSeed(input.seed, 'topology'),
          topology: deriveSeed(input.seed, 'topology'),
          'composition-dna': deriveSeed(input.seed, 'composition-dna'),
          'grammar-expansion': deriveSeed(input.seed, 'grammar-expansion'),
          'glyph-ecology': deriveSeed(input.seed, 'ecology'),
          'text-compile': deriveSeed(input.seed, 'text-compile'),
          'scene-graph': deriveSeed(input.seed, 'scene-graph'),
          quality: deriveSeed(input.seed, 'quality'),
        },
    sequence: 0,
  };
  text.generationHistory = [generation];
  const base = {
    schemaVersion: '2.0' as const,
    // Model drawings can differ even with the same variation seed.
    // Resolutions of one seed are separate quilts, so saving one keeps the others.
    id: stableId(
      generated
        ? input.seed + generated.lines.join('\n')
        : input.seed + (input.resolution ? '@' + input.resolution : ''),
      'quilt',
      0,
    ),
    seed: input.seed,
    metadata,
    semanticField: semantic,
    artDirection,
    palette: ecology.palette,
    glyphMaterials: ecology.materials,
    glyphSpecies: ecology.species,
    topology,
    compositionPlan,
    root,
    proceduralComposition: composition,
    text,
    generation,
    history: [generation],
  };
  const document: QuiltDocument = { ...base, quality: evaluateQuality(base) };
  document.generationManifest = {
    schemaVersion: '1.0',
    generatorVersion: generated?.localStyle
      ? 'loom-local-print-1'
      : generated?.referenceId
        ? 'loom-variation-2'
        : generated?.model?.operationPlan
          ? 'loom-layers-2'
          : generated
            ? 'loom-freeform-1'
            : 'loom-panels-4',
    documentId: document.id,
    seed: document.seed,
    subject: document.metadata.subject,
    provenance: document.metadata.createdBy,
    resolvedControls: controls,
    genome: composition?.dna.genome,
    structuralSignature: composition?.signature,
    referenceId: generated?.referenceId,
    localStyle: generated?.localStyle,
    model: generated?.model,
    quality: document.quality,
  };
  return document;
}
