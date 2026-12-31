import type { LocalStyle } from './printStyle';

export type Seed = string;

export type VisualSchool =
  | 'minimalist'
  | 'architectural'
  | 'organic'
  | 'signalist'
  | 'mythic'
  | 'computational'
  | 'glitch'
  | 'cartographic'
  | 'chromatic'
  | 'poetic'
  | 'monastic'
  | 'geological'
  | 'oceanic'
  | 'botanical'
  | 'brutalist'
  | 'astronomical'
  | 'expressionist'
  | 'ritual'
  | 'noise-ecology'
  | 'dream-logic';

export type TopologyFamily =
  | 'classic-grid'
  | 'mosaic'
  | 'dominant-field'
  | 'nested'
  | 'broken-grid'
  | 'columnar'
  | 'horizontal-score'
  | 'atlas'
  | 'palimpsest';

export type Bounds = { x: number; y: number; width: number; height: number };
export type TextCellBounds = { x: number; y: number; width: number; height: number };

export type CompositionGrammar =
  | 'architectural'
  | 'organic'
  | 'geological'
  | 'botanical'
  | 'computational'
  | 'ritual'
  | 'cartographic'
  | 'signal'
  | 'ruin';

export type CompositionScale = 'macro' | 'meso' | 'motif' | 'micro' | 'residue';
export type CompositionMaterial = 'stone' | 'wood' | 'bone' | 'root' | 'metal' | 'sediment' | 'signal' | 'void' | 'paper' | 'water';
export type SymmetryMode = 'bilateral' | 'near-symmetry' | 'stepped' | 'radial-suggestion' | 'broken' | 'asymmetrical';
export type OccupationMode = 'quiet' | 'pilgrimage' | 'settled' | 'working' | 'swarm' | 'signal-traffic' | 'overgrown';
export type HistoryProfile = 'preserved' | 'young' | 'weathered' | 'ruined' | 'buried' | 'repaired' | 'corrupted';
export type AtmosphereProfile = 'clear' | 'dust' | 'rain' | 'spores' | 'sparks' | 'static' | 'stars' | 'sediment';
export type AttachmentAnchor = 'top' | 'bottom' | 'left' | 'right' | 'interior' | 'exterior' | 'corner' | 'ledge' | 'cavity' | 'platform' | 'peak' | 'base' | 'path' | 'opening';
export type ProceduralNodeKind = 'composition' | 'mass' | 'structure' | 'segment' | 'motif' | 'habitat' | 'connector' | 'void' | 'subscene' | 'surface' | 'atmosphere';

export type CompositionGenome = {
  semanticTheme: string;
  silhouette: 'central-monument' | 'stepped-pyramid' | 'tapering-tower' | 'inverted-tower' | 'horizontal-megastructure' | 'archipelago' | 'clustered-settlement' | 'branching-canopy' | 'descending-roots' | 'hanging-mass' | 'cavity' | 'ring-enclosure' | 'corridor-network' | 'mountain' | 'valley' | 'layered-terrace' | 'twin-masses' | 'fragmented-ruin' | 'diagonal-ascent' | 'cascade' | 'radial-colony' | 'counterweights' | 'nested-enclosure' | 'spine-attachments' | 'field-monuments';
  spatialGrowth: 'accretion' | 'branching' | 'extrusion' | 'stacking' | 'terracing' | 'budding' | 'subdivision' | 'erosion-first' | 'path-following' | 'gravity-driven' | 'support-driven' | 'radial-expansion' | 'edge-colonization' | 'cavity-carving' | 'bridge-first' | 'network-growth';
  subdivision: 'floors' | 'chambers' | 'ribs' | 'terraces' | 'columns' | 'bays' | 'cavities' | 'strata' | 'nested-boxes' | 'branching-limbs' | 'cellular-partitions' | 'conduits' | 'shelves' | 'platforms' | 'tunnels' | 'hanging-pods';
  attachment: 'gravity' | 'support' | 'invasion' | 'orbit' | 'threshold' | 'suspension' | 'edge-colonization';
  connection: 'flow' | 'support' | 'root' | 'path' | 'tension' | 'signal' | 'threshold' | 'echo';
  repetition: 'constant' | 'alternating' | 'grouped' | 'accelerating' | 'decelerating' | 'fibonacci' | 'syncopated' | 'mirrored' | 'interrupted' | 'clustered' | 'sparse-to-dense' | 'dense-to-sparse' | 'echo-mutation';
  symmetry: SymmetryMode;
  balance: 'focal' | 'distributed' | 'counterweighted' | 'diagonal' | 'unstable';
  verticality: number;
  porosity: number;
  enclosure: number;
  fragmentation: number;
  aggregation: number;
  hierarchy: { macro: number; meso: number; motif: number; micro: number };
  scaleDistribution: number[];
  materialSystem: CompositionMaterial[];
  motifEcology: 'sparse' | 'layered' | 'nested' | 'colonizing' | 'ritual' | 'industrial' | 'inhabited' | 'residual';
  voidSystem: 'central-chamber' | 'vertical-chasm' | 'horizontal-corridor' | 'halo' | 'courtyard' | 'multiple-apertures' | 'outside-sky' | 'tunnel' | 'wedge' | 'irregular-fracture' | 'nested-cavity' | 'negative-silhouette' | 'moat' | 'breathing-band';
  historyOperators: string[];
  exceptionalEvents: string[];
  dialectSystem: 'inheritance' | 'districts' | 'strata' | 'bilingual' | 'monoculture';
  localDialectVariance: number;
  recursiveBehavior: 'echo' | 'inversion' | 'continuation' | 'secret' | 'fractal';
  topologyMode: 'topology-guided' | 'freeform-growth' | 'network-spatialized' | 'void-first' | 'hybrid';
  complexityBudget: number;
  surpriseBudget: number;
  legacyPanelExpression: 'structural' | 'subordinate' | 'disabled' | 'exposed';
  palette: { mode: 'monochrome' | 'density'; size: number; hue: number; span: number; chroma: number; lightness: number; direction: 'lightness' | 'chroma' | 'inverted' };
};

export type CompositionDNA = {
  worldArchetype: string;
  primaryGrammar: CompositionGrammar;
  secondaryGrammars: CompositionGrammar[];
  dominantOrientation: 'vertical' | 'horizontal' | 'clustered' | 'branching' | 'radial';
  symmetryMode: SymmetryMode;
  hierarchyProfile: { macroCount: number; mesoCount: number; motifCount: number; microCount: number; residue: number };
  densityProfile: { structure: number; motif: number; atmosphere: number; void: number };
  scaleProfile: { macro: number; meso: number; motif: number; micro: number; residue: number };
  materialProfile: CompositionMaterial[];
  motifFamilies: string[];
  occupationMode: OccupationMode;
  historyProfile: HistoryProfile;
  atmosphericProfile: AtmosphereProfile;
  recursiveProfile: { eligible: boolean; depth: number; chance: number };
  dialect: { structural: string[]; density: string[]; ornament: string[]; atmosphere: string[]; inhabitant: string[] };
  genome: CompositionGenome;
};

export type ProceduralNode = {
  id: string;
  seed: Seed;
  kind: ProceduralNodeKind;
  role: string;
  depth: number;
  scale: CompositionScale;
  bounds: TextCellBounds;
  minimum: { width: number; height: number };
  parentId?: string;
  material: CompositionMaterial;
  motifFamily?: string;
  motifVariant?: 'micro' | 'small' | 'medium' | 'large';
  localDialect?: Partial<CompositionDNA['dialect']>;
  attachment?: AttachmentAnchor;
  anchors: Partial<Record<AttachmentAnchor, { x: number; y: number }>>;
  visualWeight: number;
  density: number;
  repetition: { count: number; interval: number; interruption: number; phase: number };
  tags: string[];
  recursiveEligible?: boolean;
  locked?: boolean;
};

export type ProceduralRelationship = {
  id: string;
  fromId: string;
  toId: string;
  relation: 'flow' | 'tension' | 'echo' | 'threshold' | 'root' | 'support' | 'signal' | 'path';
  glyph: string;
  strength: number;
};

export type CompositionHistoryEvent = {
  id: string;
  nodeId: string;
  event: 'erosion' | 'collapse' | 'overgrowth' | 'repair' | 'abandonment' | 'flooding' | 'burn' | 'accretion' | 'infestation' | 'burial' | 'excavation' | 'signal-corruption';
  severity: number;
  seed: Seed;
};

export type ProceduralComposition = {
  version: '1.0';
  dna: CompositionDNA;
  rootId: string;
  nodes: ProceduralNode[];
  relationships: ProceduralRelationship[];
  history: CompositionHistoryEvent[];
  budgets: { nodes: number; grammarExpansions: number; motifs: number; decorators: number; subscenes: number };
  passes: string[];
  signature: string;
};

export type NodeStyle = {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number | string;
  letterSpacing?: number;
  textAnchor?: 'start' | 'middle' | 'end';
  dominantBaseline?: 'auto' | 'middle' | 'hanging';
  blendMode?: string;
};

export type NodeBase = {
  id: string;
  seed: Seed;
  bounds: Bounds;
  zIndex: number;
  semanticRole: string;
  style: NodeStyle;
  children: SceneNode[];
  locked?: boolean;
};

export type QuiltNode = NodeBase & {
  type: 'quilt';
  taxonomy: 'microquilt' | 'monoquilt' | 'recursive-quilt' | 'classic-quilt' | 'macroquilt';
  compositionId: string;
  nestedDocument?: QuiltDocument;
};

export type RegionNode = NodeBase & {
  type: 'region';
  label?: string;
  regionKind: 'field' | 'void' | 'marginalia' | 'monument';
  borderMode: 'full' | 'partial' | 'broken' | 'implied' | 'none';
  areaWeight: number;
};

export type GlyphNode = NodeBase & {
  type: 'glyph';
  glyph: string;
  speciesId: string;
  materialId: string;
  dialectMeaning: string;
};

export type TextureNode = NodeBase & {
  type: 'texture';
  pattern: string;
  density: number;
  glyphs: string[];
};

export type ConnectorNode = NodeBase & {
  type: 'connector';
  fromId: string;
  toId: string;
  relation: string;
  glyph?: string;
};

export type VoidNode = NodeBase & {
  type: 'void';
  reason: string;
  intentional: boolean;
};

export type TextNode = NodeBase & {
  type: 'text';
  text: string;
  role: 'title' | 'annotation' | 'patchnote' | 'metadata';
};

export type SceneNode = QuiltNode | RegionNode | GlyphNode | TextureNode | ConnectorNode | VoidNode | TextNode;

export type QuiltMetadata = {
  title: string;
  subject: string;
  patchnote: string;
  dialect: string;
  createdBy: 'local-generator' | 'mutation' | 'model-refinement' | 'model-extreme' | 'import';
  taxonomy: QuiltNode['taxonomy'];
};

export type SemanticField = {
  subject: string;
  invisibleSubject: string;
  forces: string[];
  tensions: string[];
  transformations: string[];
  materials: string[];
  temporalStates: string[];
  absences: string[];
  motifs: string[];
  physicalLaws: string[];
  literalism: number;
};

export type GenerationControls = {
  canvasWidth: number;
  canvasHeight: number;
  regionSizeVariance: number;
  negativeSpaceRatio: number;
  density: number;
  textDensity: number;
  textCompression: number;
  recursionDepth: number;
  scaleContrast: number;
  asymmetry: number;
  borderFrequency: number;
  titleFrequency: number;
  glyphPaletteSize: number;
  schoolBlending: number;
  disruptionIntensity: number;
  motifRepetition: number;
  connectorFrequency: number;
  macroGlyphFrequency: number;
  emojiMode: boolean;
  wordlessMode: boolean;
  maxNodeCount: number;
};

export type ArtDirection = {
  primarySchool: VisualSchool;
  secondarySchools: VisualSchool[];
  dialect: string;
  controls: GenerationControls;
  paletteMood: string;
  readingPath: string;
  symbient: { kaomoji: string; name?: string; philosophy?: string; ecology?: string };
};

export type QuiltPalette = {
  background: string;
  foreground: string;
  accent: string;
  muted: string;
  void: string;
  colors: string[];
  primaryGlyphs: string[];
  transitionGlyphs: string[];
  mode?: 'monochrome' | 'density';
  density?: Record<string, number>;
  paletteId?: string;
};

export type GlyphMaterial = {
  id: string;
  family: 'density' | 'structure' | 'flow' | 'time' | 'emergence' | 'organic' | 'fracture' | 'focus' | 'dust-and-noise';
  glyphs: string[];
  meanings: string[];
  visualBehavior: string;
};

export type GlyphSpecies = {
  id: string;
  name: string;
  materialId: string;
  candidateGlyphs: string[];
  semanticRoles: string[];
  visualWeight: number;
  density: number;
  persistence: number;
  movementTendency: 'still' | 'flow' | 'branch' | 'orbit' | 'fracture';
  affinity: string[];
  repulsion: string[];
  mutationOptions: string[];
  nestingEligibility: number;
  macroGlyphEligibility: number;
  materialAttributes: {
    mass: number;
    brightness: number;
    persistence: number;
    temperature: number;
    memory: number;
    conductivity: number;
    elasticity: number;
    age: number;
    noise: number;
    pressure: number;
    fragility: number;
    directionality: number;
    porosity: number;
  };
};

export type RegionPlan = {
  id: string;
  seed: Seed;
  bounds: Bounds;
  role: 'dominant' | 'supporting' | 'marginal' | 'void' | 'monument';
  semanticFocus: string;
  areaWeight: number;
  borderMode: RegionNode['borderMode'];
  overlap?: boolean;
};

export type TopologyRelationship = {
  id: string;
  fromId: string;
  toId: string;
  relation: 'flow' | 'tension' | 'exchange' | 'echo' | 'threshold' | 'fracture' | 'root';
  strength: number;
};

export type TopologyDefinition = {
  family: TopologyFamily;
  name: string;
  description: string;
  regionPlans: RegionPlan[];
  relationships: TopologyRelationship[];
  supportsOverlap: boolean;
};

export type CompositionPlan = {
  topology: TopologyDefinition;
  focalRegionId: string;
  voidRegionIds: string[];
  readingPaths: string[];
  scaleBands: { id: string; min: number; max: number; label: string }[];
};

export type GenerationRecord = {
  id: string;
  seed: Seed;
  subject: string;
  presetId: string;
  stageSeeds: Record<string, Seed>;
  parentId?: string;
  operation?: MutationOperation;
  sequence: number;
};

export type TextRegionMetadata = {
  id: string;
  bounds: TextCellBounds;
  semanticRole: string;
  title?: string;
  borderMode: 'full' | 'partial' | 'broken' | 'implied' | 'none';
  locked?: boolean;
  localLines: string[];
};

export type TextRelationship = {
  id: string;
  fromId: string;
  toId: string;
  relation: string;
  glyph: string;
  cell?: { x: number; y: number };
};

export type TextMacroGlyph = {
  id: string;
  kind: 'x' | 'diamond' | 'eye' | 'spiral' | 'arrow' | 'sigil';
  bounds: TextCellBounds;
  fillGlyph: string;
  center?: { x: number; y: number };
};

export type TextNestedQuilt = {
  id: string;
  bounds: TextCellBounds;
  semanticRole: string;
  document: QuiltDocument;
};

export type TextQuiltDocument = {
  schemaVersion: '2.0';
  id: string;
  generationSeed: Seed;
  width: number;
  height: number;
  lines: string[];
  semanticField: SemanticField;
  regionMetadata: TextRegionMetadata[];
  relationships: TextRelationship[];
  glyphDialect: string;
  nestedQuilts: TextNestedQuilt[];
  macroGlyphs: TextMacroGlyph[];
  generationHistory: GenerationRecord[];
};

export type MutationOperation =
  | 'mutate-all'
  | 'mutate-region'
  | 'reroll-topology'
  | 'mutate-palette'
  | 'change-dialect'
  | 'deepen-recursion'
  | 'flatten-recursion'
  | 'amplify-negative-space'
  | 'monumentalize'
  | 'fracture-region'
  | 'merge-regions'
  | 'invert-hierarchy'
  | 'introduce-foreign-species'
  | 'zoom-region'
  | 'zoom-glyph'
  | 'promote-nested'
  | 'crossbreed'
  | 'reroll-panel-contents'
  | 'split-panel'
  | 'widen-panel'
  | 'heighten-panel'
  | 'open-border'
  | 'close-border'
  | 'add-semantic-bridge'
  | 'remove-semantic-bridge'
  | 'increase-symbolic-compression'
  | 'increase-textual-compression'
  | 'increase-silence'
  | 'increase-density'
  | 'invert-density'
  | 'convert-to-macro-glyph'
  | 'mutate-patchnote'
  | 'reroll-composition-dna'
  | 'reroll-silhouette'
  | 'change-primary-grammar'
  | 'mutate-major-structure'
  | 'mutate-motif-family'
  | 'intensify-habitation'
  | 'age-structure'
  | 'restore-structure'
  | 'add-recursive-subscene'
  | 'remove-recursive-subscene'
  | 'increase-surface-ecology'
  | 'decrease-surface-ecology'
  | 'carve-void'
  | 'reconnect-structures'
  | 'intensify-atmosphere'
  | 'reduce-atmosphere'
  | 'shift-symmetry'
  | 'shift-scale-contrast';

export type QualityWarning = {
  code: string;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  advice: string;
};

export type QualityReport = {
  overall: number;
  scores: {
    hierarchy: number;
    contrast: number;
    negativeSpace: number;
    variety: number;
    recursion: number;
    connectivity: number;
    silhouette: number;
    scaleContrast: number;
    rhythm: number;
    motifCoherence: number;
    structuralIntegrity: number;
    detailDistribution: number;
    recursiveDiscoverability: number;
    inhabitance: number;
    materialCoherence: number;
    novelty: number;
  };
  warnings: QualityWarning[];
  evaluatedNodeCount: number;
  dimensions?: { technical: number; aesthetic: number; novelty: number };
};

export type GenerationManifest = {
  /** Present when the quilt fills its square at a non-standard character count. */
  resolution?: number;
  /** The character pool, how many of it are in use, and the seed they were shuffled with. */
  characters?: string;
  symbolCount?: number;
  symbolSeed?: string;
  inkDensity?: number;
  schemaVersion: '1.0';
  generatorVersion: string;
  documentId: string;
  seed: Seed;
  subject: string;
  provenance: QuiltMetadata['createdBy'];
  resolvedControls: GenerationControls;
  genome?: CompositionGenome;
  structuralSignature?: string;
  quality?: QuiltDocument['quality'];
  referenceId?: string;
  localStyle?: LocalStyle;
  model?: { id: string; iterations: number; unified?: boolean; recoveredPanels?: number[]; prompts?: string[]; mode?: string; style?: string; operationPlan?: unknown; baseSignature?: string };
};

export type QuiltDocument = {
  schemaVersion: '2.0';
  id: string;
  seed: Seed;
  metadata: QuiltMetadata;
  semanticField: SemanticField;
  artDirection: ArtDirection;
  palette: QuiltPalette;
  glyphMaterials: GlyphMaterial[];
  glyphSpecies: GlyphSpecies[];
  topology: TopologyDefinition;
  compositionPlan: CompositionPlan;
  root: QuiltNode;
  proceduralComposition?: ProceduralComposition;
  text: TextQuiltDocument;
  generation: GenerationRecord;
  quality: QualityReport;
  history: GenerationRecord[];
  generationManifest?: GenerationManifest;
};

export type GenerateInput = {
  subject: string;
  seed: Seed;
  presetId?: string;
  topologyFamily?: TopologyFamily;
  controls?: Partial<GenerationControls>;
  /** Characters per row. Omit for the standard plate. */
  resolution?: number;
  /** Draw with only these characters. Omit for the natural set. */
  characters?: string;
  symbolCount?: number;
  symbolSeed?: string;
  /** Percentage of the finished drawing's characters to keep. */
  inkDensity?: number;
  depth?: number;
  nodeBudget?: number;
  createdBy?: QuiltMetadata['createdBy'];
  mutationHint?: MutationOperation;
};

export type Stage<TInput, TOutput> = (input: TInput) => TOutput;
