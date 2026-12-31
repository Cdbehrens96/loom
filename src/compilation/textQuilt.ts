import type {
  GenerateInput,
  ProceduralComposition,
  QuiltDocument,
  SemanticField,
  TextMacroGlyph,
  TextNestedQuilt,
  TextQuiltDocument,
  ArtDirection,
} from '../domain/types';
import { TextGrid } from '../domain/textGrid';
import { inscriptions } from '../domain/symbiotica';
import type { TextTopologyDefinition } from '../generation/topologies';
import { connectColony, drawColonyPart, type ColonyPart } from '../generation/motifs/colony';
import { drawMotif, type Motif } from '../generation/motifs/library';
import { SeededRandom, stableId } from '../utils/seededRandom';

type Compilation = {
  seed: string;
  semantic: SemanticField;
  artDirection: ArtDirection;
  topology: TextTopologyDefinition;
  composition: ProceduralComposition;
  nestedFactory: (input: GenerateInput) => QuiltDocument;
};

export function compileTextQuilt({
  seed,
  semantic,
  artDirection,
  topology,
  composition,
  nestedFactory,
}: Compilation): TextQuiltDocument {
  const { width, height, relationships } = topology;
  const { controls } = artDirection;
  const grid = TextGrid.blank(width, height);
  const random = new SeededRandom(seed);
  const face = artDirection.symbient.kaomoji;
  const eye = face[0];
  const nestedQuilts: TextNestedQuilt[] = [];
  const macroGlyphs: TextMacroGlyph[] = [];

  for (const node of composition.nodes) {
    if (node.kind !== 'motif' && node.kind !== 'subscene') continue;
    const { bounds: b } = node;
    if (node.kind === 'subscene') {
      const document = nestedFactory({
        seed: node.seed,
        subject: semantic.subject,
        presetId: 'recursive',
        depth: 0,
        controls: { ...controls, wordlessMode: true, recursionDepth: 0, canvasWidth: b.width, canvasHeight: b.height },
      });
      grid.blit(TextGrid.fromLines(document.text.lines), b.x, b.y);
      nestedQuilts.push({ id: node.id, bounds: b, semanticRole: node.role, document });
    } else {
      const local = TextGrid.blank(b.width, b.height);
      if (topology.colony) drawColonyPart(local, node.role as ColonyPart, node.seed, eye, controls.density);
      else drawMotif(local, node.role as Motif, node.seed, face, controls.density);
      grid.blit(local, b.x, b.y);
      macroGlyphs.push({
        id: node.id,
        bounds: b,
        kind: node.role === 'orb' ? 'eye' : 'sigil',
        fillGlyph: eye,
        center: node.anchors.interior,
      });
    }
  }
  for (const panel of topology.regions) {
    if (panel.borderMode === 'full') grid.rectangularBorder(panel);
    if (panel.borderMode === 'partial') grid.partialBorder(panel, { left: true, bottom: true, right: true });
    if (panel.borderMode === 'implied') {
      grid.writeCell(panel.x, panel.y, '╭');
      grid.writeCell(panel.x + panel.width - 1, panel.y + panel.height - 1, '╯');
    }
  }
  if (topology.colony) connectColony(grid, topology);
  for (const { cell, glyph } of relationships) if (cell) grid.writeCell(cell.x, cell.y, glyph);
  if (!controls.wordlessMode) grid.centeredText({ x: 0, y: height - 1, width, height: 1 }, random.pick(inscriptions));
  const regionMetadata = topology.regions.map(({ id, x, y, width, height, role, borderMode }) => {
    const bounds = { x, y, width, height };
    return { id, bounds, semanticRole: role, borderMode, localLines: grid.copyRegion(bounds).toLines() };
  });
  return {
    schemaVersion: '2.0',
    id: stableId(seed, 'text-document'),
    generationSeed: seed,
    width,
    height,
    lines: grid.toLines(),
    semanticField: semantic,
    regionMetadata,
    relationships,
    glyphDialect: artDirection.dialect,
    nestedQuilts,
    macroGlyphs,
    generationHistory: [],
  };
}
