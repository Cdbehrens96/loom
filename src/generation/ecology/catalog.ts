import type { GlyphMaterial, GlyphSpecies, QuiltPalette, SemanticField, Seed, VisualSchool } from '../../domain/types';
import { EMOJI_GLYPHS } from '../../domain/glyphWidth';
import { SeededRandom, deriveSeed } from '../../utils/seededRandom';

export const GLYPH_MATERIALS: GlyphMaterial[] = [
  { id: 'density', family: 'density', glyphs: ['░', '▒', '▓', '█', '▀', '▄', '▌', '▐'], meanings: ['memory', 'pressure', 'occupation', 'certainty'], visualBehavior: 'accumulates mass in repeated fields' },
  { id: 'structure', family: 'structure', glyphs: ['─', '│', '┼', '╬', '═', '║', '╱', '╲', '╳'], meanings: ['architecture', 'law', 'boundary', 'fracture'], visualBehavior: 'holds, divides, or constrains neighboring matter' },
  { id: 'flow', family: 'flow', glyphs: ['⌁', '∿', '≈', '→', '↔', '⇌'], meanings: ['water', 'breath', 'signal', 'continuity'], visualBehavior: 'travels between fields and bends around resistance' },
  { id: 'time', family: 'time', glyphs: ['…', '⋯', '↺', '↻', '∞'], meanings: ['duration', 'waiting', 'recurrence', 'erosion'], visualBehavior: 'leaves traces of before and after' },
  { id: 'emergence', family: 'emergence', glyphs: ['✦', '✧', '※', '⟡', '∆'], meanings: ['birth', 'attention', 'revelation', 'signal'], visualBehavior: 'concentrates brightness and hierarchy' },
  { id: 'organic', family: 'organic', glyphs: ['⌁', '∿', '╱', '╲', '·', '⠂'], meanings: ['growth', 'body', 'root', 'weather'], visualBehavior: 'branches, curls, and colonizes edges' },
  { id: 'fracture', family: 'fracture', glyphs: ['╱', '╲', '╳', '≠', '⋰', '⋱'], meanings: ['conflict', 'division', 'mutation', 'escape'], visualBehavior: 'interrupts established rhythm' },
  { id: 'focus', family: 'focus', glyphs: ['⟡', '◈', '⎔', '⌾', '⊙'], meanings: ['identity', 'attention', 'crystallization', 'center'], visualBehavior: 'acts as a lens or portal for scale' },
  { id: 'dust-and-noise', family: 'dust-and-noise', glyphs: ['·', '⠂', '⠄', '⠆', '⠒', '⠲'], meanings: ['distance', 'decay', 'atmosphere', 'residue'], visualBehavior: 'fills silence without closing it' },
];

const SCHOOL_FAMILIES: Record<VisualSchool, string[]> = {
  minimalist: ['focus', 'dust-and-noise', 'emergence'], architectural: ['structure', 'density', 'fracture'], organic: ['organic', 'flow', 'dust-and-noise'], signalist: ['flow', 'structure', 'emergence'], mythic: ['focus', 'time', 'emergence'], computational: ['structure', 'time', 'density'], glitch: ['fracture', 'dust-and-noise', 'structure'], cartographic: ['structure', 'flow', 'dust-and-noise'], chromatic: ['emergence', 'flow', 'density'], poetic: ['dust-and-noise', 'flow', 'time'], monastic: ['focus', 'dust-and-noise', 'time'], geological: ['density', 'fracture', 'structure'], oceanic: ['flow', 'density', 'time'], botanical: ['organic', 'flow', 'emergence'], brutalist: ['structure', 'density', 'fracture'], astronomical: ['emergence', 'dust-and-noise', 'time'], expressionist: ['fracture', 'organic', 'emergence'], ritual: ['focus', 'time', 'structure'], 'noise-ecology': ['dust-and-noise', 'organic', 'fracture'], 'dream-logic': ['flow', 'focus', 'time'],
};

const ROLE_BY_FAMILY: Record<string, string[]> = {
  density: ['mass', 'memory', 'pressure'], structure: ['boundary', 'institution', 'support'], flow: ['transmission', 'migration', 'breath'], time: ['duration', 'recurrence', 'latency'], emergence: ['signal', 'attention', 'seed'], organic: ['growth', 'body', 'root'], fracture: ['rupture', 'refusal', 'escape'], focus: ['identity', 'portal', 'witness'], 'dust-and-noise': ['distance', 'residue', 'atmosphere'],
};

export function buildGlyphEcology(seed: Seed, semantic: SemanticField, school: VisualSchool, paletteSize: number, emojiMode = false): { materials: GlyphMaterial[]; species: GlyphSpecies[]; palette: QuiltPalette } {
  const random = new SeededRandom(deriveSeed(seed, 'glyph-ecology'));
  const families = random.shuffle(SCHOOL_FAMILIES[school]).slice(0, Math.max(3, Math.min(6, Math.ceil(paletteSize / 2))));
  const species = families.map((familyId, index) => {
    const material = GLYPH_MATERIALS.find((candidate) => candidate.id === familyId) ?? GLYPH_MATERIALS[index % GLYPH_MATERIALS.length];
    const glyphs = random.shuffle(material.glyphs).slice(0, Math.max(2, Math.min(material.glyphs.length, Math.ceil(paletteSize / families.length) + 1)));
    if (emojiMode) glyphs.push(...random.shuffle([...EMOJI_GLYPHS]).slice(0, 1));
    const movement: GlyphSpecies['movementTendency'] = material.family === 'flow' ? 'flow' : material.family === 'organic' ? 'branch' : material.family === 'fracture' ? 'fracture' : material.family === 'focus' ? 'orbit' : 'still';
    return {
      id: `species-${material.id}-${index}`,
      name: `${material.family} ${semantic.motifs[index % semantic.motifs.length]}`,
      materialId: material.id,
      candidateGlyphs: glyphs,
      semanticRoles: ROLE_BY_FAMILY[material.id],
      visualWeight: random.range(0.35, 1),
      density: random.range(0.25, 0.9),
      persistence: random.range(0.3, 0.95),
      movementTendency: movement,
      affinity: families.slice(0, 2),
      repulsion: families.slice(-1),
      mutationOptions: ['invert', 'swap-glyph', 'increase-density', 'open-border', 'nest'],
      nestingEligibility: material.id === 'focus' || material.id === 'emergence' ? 0.9 : 0.26,
      macroGlyphEligibility: material.id === 'focus' || material.id === 'structure' ? 0.88 : 0.12,
      materialAttributes: {
        mass: material.family === 'density' ? 0.9 : random.range(0.2, 0.8),
        brightness: material.family === 'emergence' ? 0.95 : random.range(0.18, 0.75),
        persistence: random.range(0.2, 0.95),
        temperature: material.family === 'fracture' ? 0.9 : random.range(0.15, 0.7),
        memory: material.family === 'time' || material.family === 'density' ? 0.88 : random.range(0.2, 0.72),
        conductivity: material.family === 'flow' || material.family === 'structure' ? 0.9 : random.range(0.15, 0.7),
        elasticity: material.family === 'organic' || material.family === 'flow' ? 0.84 : random.range(0.1, 0.64),
        age: material.family === 'density' || material.family === 'time' ? 0.9 : random.range(0.1, 0.82),
        noise: material.family === 'dust-and-noise' || material.family === 'fracture' ? 0.9 : random.range(0.1, 0.65),
        pressure: material.family === 'density' || material.family === 'structure' ? 0.84 : random.range(0.1, 0.75),
        fragility: material.family === 'emergence' || material.family === 'dust-and-noise' ? 0.82 : random.range(0.12, 0.74),
        directionality: movement === 'still' ? random.range(0.05, 0.3) : random.range(0.55, 0.98),
        porosity: material.family === 'dust-and-noise' || material.family === 'organic' ? 0.9 : random.range(0.1, 0.68),
      },
    } satisfies GlyphSpecies;
  });
  const primaryGlyphs = species.flatMap((entry) => entry.candidateGlyphs).slice(0, paletteSize);
  const transitionGlyphs = ['→', '↔', '↺', '≈', '╳'].slice(0, Math.max(3, Math.min(6, Math.ceil(paletteSize / 2))));
  const colors = random.shuffle(['#d9c7a1', '#b6c9b2', '#d08168', '#7594a8', '#e1a94f', '#8b7ea8', '#e7e1d5', '#3a3938']);
  return {
    materials: GLYPH_MATERIALS,
    species,
    palette: { background: '#11100f', foreground: colors[0], accent: colors[1], muted: colors[5], void: '#11100f', colors, primaryGlyphs, transitionGlyphs },
  };
}
