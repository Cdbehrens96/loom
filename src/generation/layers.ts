import { QUILT_SIZE } from '../domain/format.ts';
import { isSafeGlyph } from '../domain/glyphWidth.ts';
import { SeededRandom } from '../utils/seededRandom.ts';

const { canvasWidth: width, canvasHeight: height } = QUILT_SIZE;
type Plot = (x: number, y: number, stroke?: string) => void;

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error('Invalid layer program.');
}

function segment(x: number, y: number, u: number, v: number, plot: Plot) {
  const dx = u - x,
    dy = v - y;
  const n = Math.max(Math.abs(dx), Math.abs(dy), 1);
  const stroke =
    Math.abs(dx) > 3 * Math.abs(dy) ? '─' : Math.abs(dy) > 2 * Math.abs(dx) ? '│' : dx * dy < 0 ? '╱' : '╲';
  for (let i = 0; i <= n; i++) plot(Math.round(x + (dx * i) / n), Math.round(y + (dy * i) / n), stroke);
}

// Even-odd scanlines also handle concave silhouettes and deliberate self-crossings.
function polygon(points: number[], plot: Plot) {
  for (let y = 0; y < height; y++) {
    const cuts: number[] = [];
    for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
      const a = points[i + 1],
        b = points[j + 1];
      if (a > y !== b > y) cuts.push(points[i] + ((y - a) * (points[j] - points[i])) / (b - a));
    }
    cuts.sort((a, b) => a - b);
    for (let i = 0; i < cuts.length; i += 2) {
      for (let x = Math.max(0, Math.ceil(cuts[i])); x <= Math.min(width - 1, cuts[i + 1]); x++) plot(x, y);
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, solid: boolean, plot: Plot) {
  check(rx > 0 && ry > 0);
  for (let y = -ry; y <= ry; y++) {
    const span = Math.round(rx * Math.sqrt(1 - (y / ry) ** 2));
    if (solid) for (let x = -span; x <= span; x++) plot(cx + x, cy + y);
    else {
      plot(cx - span, cy + y);
      plot(cx + span, cy + y);
    }
  }
  if (!solid)
    for (let x = -rx; x <= rx; x++) {
      const span = Math.round(ry * Math.sqrt(1 - (x / rx) ** 2));
      plot(cx + x, cy - span);
      plot(cx + x, cy + span);
    }
}

function integer(token: string) {
  check(/^-?\d{1,3}$/.test(token) && Math.abs(Number(token)) <= 240);
  return Number(token);
}

function marks(value: string) {
  check(value && !/\p{L}{2}/u.test(value.replace(/[oO]{2}|[xX]{2}/g, '00')));
  return value.split(';').map((row) =>
    Array.from(row, (c) => {
      if (c === '@') return ' ';
      if (c === ' ') return '';
      if (isSafeGlyph(c) && !/\p{L}/u.test(c)) return c;
      return /[oO○●]/.test(c) ? '0' : /[xX]/.test(c) ? '╳' : '·';
    }),
  );
}

/** Bounded text instructions only. No eval, arbitrary expressions or recursive commands. */
export function renderLayers(program: string, seed: string) {
  check(program.length <= 24000);
  const commands = program.trim().split(/\r?\n/);
  check(commands.length <= 200);
  const cells: string[][] = Array.from({ length: height }, () => Array(width).fill(' '));
  const random = new SeededRandom(seed);
  const put = (x: number, y: number, c: string) => {
    if (c && x >= 0 && x < width && y >= 0 && y < height) cells[y][x] = c;
  };
  let budget = 800,
    layers = 0;
  for (const raw of commands) {
    const line = raw.trim();
    if (!line || line.startsWith('```')) continue;
    if (/^layer\b/i.test(line)) {
      check(++layers <= 16);
      continue;
    }
    check(line.length <= 1024);
    const repeat = /^repeat +(\d+) +(-?\d+) +(-?\d+) +(.+)$/.exec(line);
    const [count, dx, dy] = repeat ? repeat.slice(1, 4).map(integer) : [1, 0, 0];
    budget -= count;
    check(count >= 1 && count <= 32 && budget >= 0);
    const command = repeat ? repeat[4] : line;
    const stamp = /^stamp +(-?\d+) +(-?\d+) (.+)$/.exec(command);
    const [op, ink, ...args] = command.split(/ +/);
    const scatter = op === 'scatter';
    const amount = scatter ? integer(args.shift() ?? '') : 1;
    check(amount > 0);
    const points = stamp ? stamp.slice(1, 3).map(integer) : args.map(integer);
    // A model may stop a polyline after its last x. Keep only complete vertices.
    if ((op === 'path' || op === 'fill') && points.length % 2) points.pop();
    check(points.length % 2 === 0 && points.length <= 96);
    const auto = op === 'path' && ink === 'AUTO';
    const tiles = marks(stamp ? stamp[3] : auto ? '─' : ink);
    const plot: Plot = (x, y, stroke) => {
      if (x < 0 || x >= width || y < 0 || y >= height) return;
      const row = tiles[y % tiles.length];
      if (!row.length) return;
      const c = auto && stroke ? stroke : row[x % row.length];
      if (c !== ',') put(x, y, c);
    };
    for (let i = 0; i < count; i++) {
      const p = points.map((v, k) => v + i * (k % 2 === 0 ? dx : dy));
      if (stamp) {
        tiles.forEach((row, y) => row.forEach((c, x) => put(p[0] + x, p[1] + y, c)));
      } else if (op === 'path' || op === 'fill') {
        check(p.length >= (op === 'fill' ? 6 : 4));
        if (op === 'fill') {
          polygon(p, plot);
          p.push(p[0], p[1]);
        }
        for (let j = 2; j < p.length; j += 2) segment(p[j - 2], p[j - 1], p[j], p[j + 1], plot);
      } else if (op === 'oval' || op === 'ring') {
        check(p.length === 4);
        ellipse(p[0], p[1], points[2], points[3], op === 'oval', plot);
      } else if (scatter) {
        check(p.length === 4 && p[0] <= p[2] && p[1] <= p[3]);
        for (let j = 0; j < amount; j++) plot(random.int(p[0], p[2]), random.int(p[1], p[3]));
      } else throw new Error('Unknown layer command.');
    }
  }
  const lines = cells.map((row) => row.join(''));
  check(layers >= 2 && lines.join('').replace(/ /g, '').length >= 20);
  return { lines, layers };
}
