import type { GenerateInput, QuiltDocument } from '../domain/types';
import type { LocalStyle } from '../domain/printStyle';
import { composePrint, fit } from './localPrint';
import { customResolution, DRAWING_MIN, QUILT_SIZE, quiltSize } from '../domain/format';
import { applyCharacters, chosenSymbols, parseCharacters, thin, type SymbolChoice } from '../domain/characters';
import { isSafeGlyph } from '../domain/glyphWidth';
import { inscriptionGlyphs } from '../domain/symbiotica';
import { evaluateQuality } from '../quality/critic';
import { SeededRandom, stableId } from '../utils/seededRandom';
import { composedQuilt, generateQuilt } from './generate';
import { inscribe } from './modelDrawing';
import { TextGrid } from '../domain/textGrid';
import { drawMotif } from './motifs/library';
import { reflectGlyph } from './layers';

type Grid = string[][];
const countInk = (rows: Grid) => rows.reduce((sum, row) => sum + row.filter((c) => c !== ' ').length, 0);
const blank = (w: number, h: number) => Array.from({ length: h }, () => Array<string>(w).fill(' '));

// Match a reference to the target resolution. Ink survives reduction; when
// enlarging, each mark covers the cells that its original occupied.
function resample(rows: Grid, scale: number): Grid {
  const width = Math.max(1, Math.round(rows[0].length * scale)),
    height = Math.max(1, Math.round(rows.length * scale));
  if (scale <= 1) return fit(rows, width, height);
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => rows[Math.floor(y / scale)]?.[Math.floor(x / scale)] ?? ' '),
  );
}

// Align old plates at cell scale. Discard inherited lettering and coloured emoji.
function normalize(source: QuiltDocument, w: number = QUILT_SIZE.canvasWidth) {
  const plateWidth = customResolution(source) ?? QUILT_SIZE.canvasWidth;
  const cells = align(source, plateWidth, plateWidth / 2);
  return plateWidth === w ? cells : resample(cells, w / plateWidth);
}

function align(source: QuiltDocument, w: number, h: number) {
  const { lines, width, height } = source.text;
  const left = Math.floor((w - width) / 2),
    top = Math.floor((h - height) / 2);
  // Letters are ink rather than lettering when they were chosen by hand.
  const custom = !!source.generationManifest?.characters;
  const lettering = (c: string) => (custom ? inscriptionGlyphs.includes(c) : /[\p{L}∄]/u.test(c));
  const cells = blank(w, h);
  for (let y = 0; y < h; y++) {
    const row = lines[y - top];
    if (!row) continue;
    let x = left;
    for (const c of row) {
      if (x >= w) break;
      if (x >= 0 && isSafeGlyph(c) && !lettering(c)) cells[y][x] = c;
      x++;
    }
  }
  return cells;
}

function crop(rows: Grid) {
  let left = Infinity,
    right = -1,
    top = Infinity,
    bottom = -1;
  rows.forEach((row, y) =>
    row.forEach((c, x) => {
      if (c === ' ') return;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }),
  );
  if (right < 0) return [];
  return rows.slice(top, bottom + 1).map((row) => row.slice(left, right + 1));
}

// Only part the print at whitespace running all the way through it. A face,
// a window or an outline that crosses a potential seam vetoes the cut.
function divide(rows: Grid, across: boolean) {
  const length = across ? rows[0].length : rows.length;
  const counts = Array<number>(length).fill(0);
  rows.forEach((row, y) =>
    row.forEach((c, x) => {
      if (c !== ' ') counts[across ? x : y]++;
    }),
  );
  const total = counts.reduce((a, b) => a + b, 0);
  const parts: Grid[] = [];
  let start = 0,
    ink = 0,
    remaining = total;
  const slice = (end: number) =>
    crop(across ? rows.map((row) => row.slice(start, end)) : rows.slice(start, end));
  for (let i = 0; i < length; i++) {
    ink += counts[i];
    remaining -= counts[i];
    if (counts[i]) continue;
    const end = i;
    while (counts[i + 1] === 0) i++;
    // A single-cell gutter is sufficient between two continuous frame edges.
    const framed =
      counts[end - 1] >= (across ? rows.length : rows[0].length) * 0.75 &&
      counts[i + 1] >= (across ? rows.length : rows[0].length) * 0.75;
    if (
      (!framed && i === end) ||
      ink < 28 ||
      remaining < 28 ||
      end - start < (across ? 9 : 5) ||
      length - i - 1 < (across ? 9 : 5)
    )
      continue;
    parts.push(slice(end));
    start = i + 1;
    ink = 0;
  }
  if (start) parts.push(slice(length));
  return parts;
}

const verticalReflection = new Map<string, string>();
for (const [a, b] of [
  '╱╲',
  '/\\',
  '┌└',
  '┐┘',
  '┬┴',
  '╭╰',
  '╮╯',
  '╔╚',
  '╗╝',
  '╦╩',
  '▀▄',
  '↑↓',
  '↗↘',
  '↖↙',
  ".'",
]) {
  verticalReflection.set(a, b);
  verticalReflection.set(b, a);
}

// Pack intact groups into their original space. Reallocate only blank cells.
function arrange(source: Grid, random: SeededRandom, w: number, h: number) {
  const plate = blank(w, h);
  const alignment = random.pick([0.22, 0.5, 0.78]);
  const align = random.bool();
  const faceIn = random.bool();
  let roomForCopies = 2200 * (w / QUILT_SIZE.canvasWidth) ** 2 - countInk(source);

  function place(rows: Grid, left: number, top: number, width: number, height: number, depth: number) {
    const horizontal = depth < 2 ? divide(rows, true) : [],
      vertical = depth < 2 ? divide(rows, false) : [];
    const across = horizontal.length > 0 && (!vertical.length || random.bool());
    const groups = across ? horizontal : vertical;
    if (groups.length) {
      const pieces = random.shuffle(groups);
      const span = (part: Grid) => (across ? part[0].length : part.length);
      const room = (across ? width : height) - pieces.reduce((sum, part) => sum + span(part), 0);
      const maxGap = Math.floor(room / (pieces.length - 1));
      const gap = random.int(Math.min(2, maxGap), maxGap);
      const extra = room - gap * (pieces.length - 1);
      let offset = 0;
      pieces.forEach((part, i) => {
        const size = span(part) + Math.floor(extra / pieces.length) + Number(i < extra % pieces.length);
        if (across) place(part, left + offset, top, size, height, depth + 1);
        else place(part, left, top + offset, width, size, depth + 1);
        offset += size + gap;
      });
      return;
    }
    const cols = rows[0].length;
    const center = (space: number) => Math.round(space * (align ? alignment : random.range(0.12, 0.88)));
    const reflect = faceIn && depth > 0 ? left + width / 2 > w / 2 : random.bool();
    const ink = countInk(rows);
    const pair = ink <= roomForCopies && width >= 2 * cols + 5 && rows.length >= 8 && random.bool(0.6);
    const stack =
      ink <= roomForCopies && !pair && rows.length >= 5 && height >= 2 * rows.length + 4 && random.bool(0.55);
    if (pair || stack) roomForCopies -= ink;
    const x0 = center(pair ? Math.floor(width / 2) - cols - 2 : width - cols);
    const y0 = center(stack ? Math.floor(height / 2) - rows.length - 2 : height - rows.length);
    rows.forEach((row, j) =>
      row.forEach((c, i) => {
        const x = x0 + (reflect ? cols - 1 - i : i);
        const y = y0 + j;
        const mark = reflect ? reflectGlyph(c) : c;
        plate[top + y][left + x] = mark;
        if (pair) plate[top + y][left + width - 1 - x] = reflectGlyph(mark);
        if (stack) plate[top + height - 1 - y][left + x] = verticalReflection.get(mark) ?? mark;
      }),
    );
  }
  place(source, 0, 0, w, h, 0);
  return plate;
}

// Distance in character widths. Rows are twice as tall as columns. A pair of
// sweeps gives a contour field around every mark, including open line art.
function distances(rows: Grid) {
  const w = rows[0].length,
    h = rows.length;
  const d = rows.map((row) => row.map<number>((c) => (c === ' ' ? w + h : 0)));
  for (const sign of [1, -1]) {
    for (let y = sign === 1 ? 0 : h - 1; y >= 0 && y < h; y += sign) {
      for (let x = sign === 1 ? 0 : w - 1; x >= 0 && x < w; x += sign) {
        const prev = d[y - sign];
        d[y][x] = Math.min(
          d[y][x],
          (d[y][x - sign] ?? w) + 1,
          (prev?.[x] ?? w) + 2,
          (prev?.[x - 1] ?? w) + 2.24,
          (prev?.[x + 1] ?? w) + 2.24,
        );
      }
    }
  }
  // Only spaces reachable from the edge are background. Leave enclosed
  // windows and the insides of figures untouched, even if they're very large.
  const queue: number[] = [];
  const open = new Uint8Array(w * h);
  function visit(x: number, y: number) {
    const i = y * w + x;
    if (!d[y]?.[x] || open[i]) return;
    open[i] = 1;
    queue.push(i);
  }
  for (let x = 0; x < w; x++) {
    visit(x, 0);
    visit(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    visit(0, y);
    visit(w - 1, y);
  }
  for (const i of queue) {
    const x = i % w,
      y = Math.floor(i / w);
    visit(x - 1, y);
    visit(x + 1, y);
    visit(x, y - 1);
    visit(x, y + 1);
  }
  return d.map((row, y) => row.map((v, x) => (open[y * w + x] ? v : 0)));
}

// One continuous grain for the whole print, so separated surfaces share
// their light source and small details retain the original contrast.
function engrave(rows: Grid, random: SeededRandom) {
  const w = rows[0].length,
    h = rows.length;
  const spacing = random.int(7, 17);
  const phase = random.range(0, Math.PI * 2);
  const cx = random.int(Math.round(w * 0.2), Math.round(w * 0.8)),
    cy = random.int(Math.round(h * 0.2), Math.round(h * 0.8));
  const style = random.int(0, 5);
  const slope = random.pick([-1, 1]);
  const ink = random.pick(['█', '▀', '▄', '▓']);
  const tone = random.pick(['░', '▒', '═', '─']);
  const weight = random.pick(['═', '─', '─', '─']);
  function grain(x: number, y: number) {
    const a = x - cx,
      b = (y - cy) * 2;
    const v = [
      Math.hypot(a, b),
      b + spacing * 0.5 * Math.sin(phase + a / 15),
      Math.abs(a) + Math.abs(b),
      Math.max(Math.abs(a), Math.abs(b)),
      a + 4 * Math.sin(phase + b / 10),
      a + slope * b * 0.6,
    ][style];
    return (((v % spacing) + spacing) % spacing) / spacing;
  }
  return rows.map((row, y) =>
    row
      .join('')
      .replace(/[░▒▓█▀▄▌▐]+|([≈~∿.·─═_\-])\1{6,}/g, (run, _mark, x: number) => {
        if (/^[─═_\-]/.test(run)) return weight.repeat(run.length);
        return Array.from(run, (c, i) => {
          const t = grain(x + i, y);
          if (/[≈~∿.·]/.test(c)) return t < 0.33 ? c : t < 0.7 ? '·' : ' ';
          if (/[░▒]/.test(c)) return t < 0.16 ? tone : t < 0.56 ? '░' : '·';
          if (run.length < 3) return ink;
          return t < 0.5 ? ink : t < 0.86 ? tone : '─';
        }).join('');
      })
      .split(''),
  );
}

// Use the deepest open space for one secondary impression. Either the whole
// motif fits, with its breathing room, or nothing is transferred.
function accent(plate: Grid, distances: number[][], budget: number, random: SeededRandom) {
  const w = plate[0].length,
    h = plate.length;
  let radius = 0,
    cx = 0,
    cy = 0;
  const side = random.bool() ? 0 : 1;
  for (let y = 5; y < h - 5; y++)
    for (let x = 9; x < w - 9; x++) {
      const space = Math.min(x, w - 1 - x, y * 2, (h - 1 - y) * 2, distances[y][x] - 2);
      const score = space * (Math.floor(x / (w / 2)) === side ? 1 : 0.78);
      if (score > radius) {
        radius = score;
        cx = x;
        cy = y;
      }
    }
  if (radius < 9) return false;
  const kind = random.pick([
    'moth',
    'tide',
    'crystal',
    'walker',
    'forest',
    'village',
    'birds',
    'peaks',
    'gate',
  ] as const);
  for (let size = Math.min(Math.round((17 * w) / QUILT_SIZE.canvasWidth), Math.floor(radius)); size >= 9; size -= 2) {
    const grid = TextGrid.blank(2 * size - 1, size);
    drawMotif(grid, kind, random.seed, random.pick(['·.·', '+ +', '0─0']), 0);
    const patch = crop(grid.toLines().map((line) => [...line]));
    if (!patch.length) continue;
    const left = cx - Math.floor(patch[0].length / 2),
      top = cy - Math.floor(patch.length / 2);
    if (
      countInk(patch) > budget ||
      patch.some((row, j) => row.some((_, i) => distances[top + j][left + i] < 4))
    )
      continue;
    patch.forEach((row, j) =>
      row.forEach((c, i) => {
        plate[top + j][left + i] = c;
      }),
    );
    return true;
  }
  return false;
}

function ground(plate: Grid, source: Grid, random: SeededRandom) {
  const w = plate[0].length,
    h = plate.length;
  const area = (w / QUILT_SIZE.canvasWidth) ** 2;
  const ink = countInk(plate);
  let budget = Math.floor(Math.min(420 * area, ink * 0.27, 3000 * area - ink));
  if (budget < 12) return;
  const d = distances(source);
  if (random.bool(0.5) && accent(plate, d, budget, random)) return;
  // Follow the silhouette in long, separated strokes. Prefer whole lines
  // near a single horizon and stop before crowding the negative space.
  const horizon = random.int(8, h - 9),
    period = random.int(3, 6);
  const contour = random.bool();
  const rows = Array.from({ length: h - 4 }, (_, i) => i + 2).sort(
    (a, b) => Math.abs(a - horizon) - Math.abs(b - horizon),
  );
  for (const y of rows) {
    const phase = Math.abs(y - horizon) % period;
    if (phase > 1) continue;
    const mark = phase ? '·' : '─';
    const clear = (x: number) =>
      x < w - 2 && d[y][x] >= 4 && (contour ? d[y][x] < period * 2 + 4 : Math.abs(y - horizon) < period * 4);
    for (let x = 2; x < w - 2; x++) {
      if (!clear(x)) continue;
      const start = x;
      while (clear(x)) x++;
      const span = x - start;
      if (span < 9 || span > budget) continue;
      plate[y].fill(mark, start, x);
      budget -= span;
    }
  }
}

export function variationQuilt(recipe: GenerateInput, source: QuiltDocument) {
  const random = new SeededRandom(recipe.seed + '|' + source.id);
  const { canvasWidth: w, canvasHeight: h } = quiltSize(recipe.resolution);
  const original = crop(normalize(source, w));
  const rows = original.length ? arrange(original, random, w, h) : normalize(generateQuilt(recipe), w);
  const plate = engrave(rows, random);
  ground(plate, rows, random);
  const lines = plate.map((row) => row.join(''));
  const wordless = recipe.controls?.wordlessMode !== false;
  return composedQuilt(
    recipe.seed,
    source.metadata.subject,
    inscribe(lines, recipe.seed, wordless),
    wordless,
    undefined,
    source.id,
  );
}

// Prefer intact panels when a reference contains multiple independent drawings.
function subjects(rows: Grid, depth = 0): Grid[] {
  if (depth === 2) return [rows];
  const across = divide(rows, true);
  const parts = across.length ? across : divide(rows, false);
  return parts.length ? parts.flatMap((part) => subjects(part, depth + 1)) : [rows];
}

/** The same recipe, style and reference give the same composition at any resolution. */
export function localQuilt(
  { resolution, characters, symbolCount, symbolSeed, inkDensity, ...input }: GenerateInput,
  style: LocalStyle,
  reference?: QuiltDocument,
): QuiltDocument {
  const size = quiltSize(resolution);
  const standard = size.canvasWidth === QUILT_SIZE.canvasWidth;
  // Leave standard quilts exactly as they were before resolutions existed.
  const recipe = standard ? input : { ...input, resolution: size.canvasWidth };
  const doc =
    size.canvasWidth < DRAWING_MIN
      ? reduceLocal(recipe, style, size.canvasWidth, reference)
      : drawLocal(recipe, style, size, reference);
  if (!standard && doc.generationManifest) doc.generationManifest.resolution = size.canvasWidth;
  const chosen = parseCharacters(characters ?? '').characters;
  const choice: SymbolChoice = {
    ...(chosen && { characters: chosen, symbolCount, symbolSeed }),
    ...(inkDensity !== undefined && inkDensity < 100 && { inkDensity: Math.max(0, inkDensity) }),
  };
  return Object.keys(choice).length ? withInk(doc, choice) : doc;
}

// Too coarse for motifs or lettering. Combine the ink of a small drawing instead.
function reduceLocal(recipe: GenerateInput, style: LocalStyle, width: number, reference?: QuiltDocument) {
  const drawing = drawLocal(
    { ...recipe, resolution: DRAWING_MIN, controls: { ...recipe.controls, wordlessMode: true } },
    style,
    quiltSize(DRAWING_MIN),
    reference,
  );
  const rows = drawing.text.lines.map((line) => [...line]);
  const lines = resample(rows, width / DRAWING_MIN).map((row) => row.join(''));
  const doc = composedQuilt(recipe.seed, drawing.metadata.subject, lines, true, undefined, reference?.id);
  if (doc.generationManifest) doc.generationManifest.localStyle = style;
  return doc;
}

function withInk(source: QuiltDocument, choice: SymbolChoice): QuiltDocument {
  const { symbolSeed, inkDensity } = choice;
  const symbols = chosenSymbols(choice, source.seed);
  const recast = applyCharacters(source.text.lines, symbols, source.seed, symbolSeed);
  const lines = inkDensity === undefined ? recast : thin(recast, inkDensity, source.seed);
  const id = stableId(
    [source.id, symbols, symbolSeed, inkDensity].filter((part) => part !== undefined && part !== '').join('|'),
    'quilt',
  );
  const doc: QuiltDocument = {
    ...source,
    id,
    text: {
      ...source.text,
      lines,
      regionMetadata: source.text.regionMetadata.map((region) => {
        const { x, y, width, height } = region.bounds;
        return { ...region, localLines: lines.slice(y, y + height).map((row) => row.slice(x, x + width)) };
      }),
    },
  };
  doc.quality = evaluateQuality(doc);
  if (doc.generationManifest)
    doc.generationManifest = { ...doc.generationManifest, documentId: id, ...choice, quality: doc.quality };
  return doc;
}

function drawLocal(
  recipe: GenerateInput,
  style: LocalStyle,
  size: ReturnType<typeof quiltSize>,
  reference?: QuiltDocument,
) {
  if (style === 'Original') {
    const doc = reference ? variationQuilt(recipe, reference) : generateQuilt(recipe);
    if (doc.generationManifest) doc.generationManifest.localStyle = style;
    return doc;
  }
  const base = reference ?? generateQuilt(recipe);
  let rows = crop(normalize(base, size.canvasWidth));
  if (!rows.length) rows = crop(normalize(generateQuilt(recipe), size.canvasWidth));
  const random = new SeededRandom([recipe.seed, reference?.id, style].join('|'));
  const pieces = subjects(rows);
  const plate = composePrint(style, rows, random.shuffle(pieces), random, size);
  const wordless = recipe.controls?.wordlessMode !== false;
  const lines = inscribe(
    plate.map((row) => row.join('')),
    recipe.seed,
    wordless,
  );
  return composedQuilt(recipe.seed, base.metadata.subject, lines, wordless, undefined, reference?.id, style);
}
