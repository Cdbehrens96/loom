import type {
  GenerationControls,
  SemanticField,
  Seed,
  TextCellBounds,
  TopologyFamily,
  TextRelationship,
} from '../../domain/types';
import { deriveSeed, SeededRandom, stableId } from '../../utils/seededRandom';

export type TextRegionPlan = TextCellBounds & {
  id: string;
  seed: Seed;
  role: 'dominant' | 'supporting' | 'marginal' | 'void' | 'monument';
  semanticFocus: string;
  title?: string;
  borderMode: 'full' | 'partial' | 'broken' | 'implied' | 'none';
  span: { columns: number; rows: number };
  areaWeight: number;
};

export type TextTopologyDefinition = {
  colony: boolean;
  family: TopologyFamily;
  name: string;
  description: string;
  width: number;
  height: number;
  regions: TextRegionPlan[];
  regionPlans: TextRegionPlan[];
  relationships: TextRelationship[];
  supportsOverlap: boolean;
};

export type TextTopologyInput = {
  seed: Seed;
  family: TopologyFamily;
  controls: GenerationControls;
  semantic: SemanticField;
};

// Contiguous rectangles of the same letter form a single panel. Adjacent
// panels share a one-cell gutter, including along the edge of a large span.
const layouts: Record<TopologyFamily, string[]> = {
  'classic-grid': ['abc/def/ghi'],
  mosaic: ['aabc/ddbe/fghi/jjkk', 'abbc/adec/ffgg/hijk', 'abccd/efggh/ijkll/mnoop'],
  'dominant-field': ['aaab/aaac/aaad/eeff', 'abbbd/ebbbf/gbbbh'],
  nested: ['abbc/deef/geeh/ijjk', 'aabb/ccde/ccfg/hiij'],
  'broken-grid': ['ab.c/defg/.hhj/k..l', 'a.bc/def./gehi/.ejk'],
  columnar: ['abc/adc/aef/geh', 'abcd/aecd/afcg/ahij'],
  'horizontal-score': ['aaaa/bccd/eeff/gggg', 'aabb/cccc/deff/gggh'],
  atlas: ['abcde/fgggh/igggj/klmno', 'aabc/defg/dhig/jkll'],
  palimpsest: ['aabc/aade/fggh/iggj', 'abbc/adde/ffgg/jhii'],
};

function divisions(count: number, length: number, random: SeededRandom, variance: number) {
  const step = (length - 1) / count;
  return Array.from(
    { length: count + 1 },
    (_, i) => 1 + Math.round(step * (i + (i && i < count ? random.range(-0.16, 0.16) * variance : 0))),
  );
}

export function generateTopology({ seed, family, controls, semantic }: TextTopologyInput): TextTopologyDefinition {
  const random = new SeededRandom(seed);
  const { canvasWidth: width, canvasHeight: height } = controls;
  const compact = width < 70 || height < 32;
  const sparse = controls.density < 0.4 || controls.negativeSpaceRatio > 0.42;
  const colony =
    !compact &&
    !sparse &&
    family !== 'nested' &&
    (controls.macroGlyphFrequency > 0.68 || controls.density > 0.72 || random.bool(0.32));
  const layout = compact
    ? width >= 40
      ? 'ab'
      : 'a'
    : colony
      ? random.pick([
          'abbc/abbd/aefd/ghij',
          'aabc/aadc/efgg/higg',
          'abcd/abce/ffge/hhij',
          'abb/abb/cde',
          'abc/abd/eef',
          'abb/acc/def',
          'abcc/abcc/adef/ghef',
          'abbc/abbd/eefd/gghi',
          'abcd/abed/ffeg/hijk',
        ])
      : sparse
        ? random.pick(['.a./bcd/.e.', 'a.b/.cc/dcc', 'aa./aa./.bc'])
        : random.pick(layouts[family]);
  const rows = layout.split('/');
  if (random.bool()) rows.reverse();
  if (random.bool()) rows.forEach((row, i) => (rows[i] = [...row].reverse().join('')));
  const xs = divisions(rows[0].length, width, random, controls.regionSizeVariance);
  const ys = divisions(rows.length, height, random, controls.regionSizeVariance);
  const regions: TextRegionPlan[] = [];
  const framed = !sparse && random.bool(controls.borderFrequency);
  for (const key of new Set(rows.join(''))) {
    if (key === '.') continue;
    const top = rows.findIndex((row) => row.includes(key));
    const left = rows[top].indexOf(key);
    const columns = rows[top].lastIndexOf(key) - left + 1;
    const heightInRows = rows.filter((row) => row.includes(key)).length;
    const w = xs[left + columns] - xs[left] - 1;
    const h = ys[top + heightInRows] - ys[top] - 1;
    const i = regions.length;
    regions.push({
      id: stableId(seed, 'panel', i),
      seed: deriveSeed(seed, 'panel-' + i),
      x: xs[left],
      y: ys[top],
      width: w,
      height: h,
      span: { columns, rows: heightInRows },
      areaWeight: w * h,
      role: 'supporting',
      semanticFocus: semantic.motifs[i % semantic.motifs.length],
      borderMode: colony
        ? 'none'
        : framed
          ? random.bool(controls.disruptionIntensity * 0.5)
            ? 'partial'
            : 'full'
          : random.bool(controls.borderFrequency * 0.45)
            ? 'implied'
            : 'none',
    });
  }
  const largest = regions.reduce((a, b) => (a.areaWeight > b.areaWeight ? a : b));
  largest.role = 'dominant';
  const relationships: TextRelationship[] = [];
  for (const a of regions)
    for (const b of regions) {
      const left = Math.max(a.x, b.x),
        top = Math.max(a.y, b.y);
      const right = Math.min(a.x + a.width, b.x + b.width);
      const bottom = Math.min(a.y + a.height, b.y + b.height);
      const across = a.x + a.width + 1 === b.x && bottom > top;
      const down = a.y + a.height + 1 === b.y && right > left;
      if (!(across || down) || (relationships.length && !colony && !random.bool(controls.connectorFrequency))) continue;
      const cell = across
        ? { x: right, y: Math.floor((top + bottom) / 2) }
        : { x: Math.floor((left + right) / 2), y: bottom };
      const [relation, glyph] = random.pick([
        ['flow', across ? '→' : '↓'],
        ['echo', '≡'],
        ['threshold', '∴'],
        ['tension', '≠'],
        ['exchange', across ? '↔' : '↕'],
      ]);
      relationships.push({
        id: stableId(seed, 'link', relationships.length),
        fromId: a.id,
        toId: b.id,
        relation,
        glyph,
        cell,
      });
    }
  return {
    colony,
    family,
    name: colony ? 'colony' : family,
    description: rows.join('/'),
    width,
    height,
    regions,
    regionPlans: regions,
    relationships,
    supportsOverlap: false,
  };
}
