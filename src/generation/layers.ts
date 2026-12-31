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
      if (c === '◇' || c === '◆') return '⟡';
      if (isSafeGlyph(c) && !/\p{L}/u.test(c)) return c;
      return /[oO○●]/.test(c) ? '0' : /[xX]/.test(c) ? '╳' : '·';
    }),
  );
}

type Put = (x: number, y: number, c: string) => void;

const reflected = new Map<string, string>();
for (const [left, right] of [
  '╱╲',
  '/\\',
  '()',
  '[]',
  '{}',
  '<>',
  '┌┐',
  '└┘',
  '├┤',
  '╭╮',
  '╰╯',
  '╔╗',
  '╚╝',
  '▌▐',
  '←→',
]) {
  reflected.set(left, right);
  reflected.set(right, left);
}

export function reflectGlyph(c: string) {
  return reflected.get(c) ?? c;
}

function terraces(put: Put, motif: string[], [cx, top, half, growth, n, gap = 3]: number[]) {
  check(n >= 1 && n <= 16 && gap >= 1 && gap <= 24 && half > 0 && motif.length > 0 && motif.length <= 24);
  for (let i = 0; i < n; i++) {
    const w = half + i * growth,
      y = top + i * 3;
    if (w < 1 || y >= height || y + 2 < 0) continue;
    for (let x = Math.max(0, cx - w - 2); x <= Math.min(width - 1, cx + w + 2); x++) {
      const offset = x - cx,
        edge = w - Math.abs(offset);
      put(x, y, edge >= 0 ? '▄' : ' ');
      put(x, y + 1, edge === 0 ? '│' : ' ');
      put(x, y + 2, edge < 0 ? ' ' : edge > 0 ? '─' : offset < 0 ? '└' : '┘');
    }
    // Repeat in pairs from the two edges. Never print a partial ornament.
    const pitch = motif.length + gap;
    // Start at the first potentially visible pair when the sides extend off page.
    const skip = Math.max(
      0,
      Math.floor((w - Math.max(Math.abs(cx), Math.abs(cx - width + 1)) - motif.length - 2) / pitch),
    );
    for (let k = 2 + skip * pitch; k + motif.length <= w; k += pitch) {
      motif.forEach((c, j) => {
        put(cx - w + k + j, y + 1, c);
        put(cx + w - k - j, y + 1, reflectGlyph(c));
      });
    }
  }
}

function carve(put: Put, cx: number, top: number, rows: string[][]) {
  rows.forEach((row, i) => {
    const left = cx - Math.floor(row.length / 2);
    for (let j = -2; j < row.length + 2; j++) put(left + j, top + i, row[j] || ' ');
  });
}

function split(cells: string[][], [x, top, bottom, shift]: number[], mask?: Uint8Array) {
  check(top <= bottom && shift >= 1 && shift <= width);
  for (let y = Math.max(0, top); y <= Math.min(height - 1, bottom); y++) {
    const d = y - top;
    const seam = Math.max(0, x + Math.round(shift * 0.55 * Math.sin(d * 0.8)));
    const step = Math.max(1, Math.round(shift * (0.65 + 0.35 * Math.cos(Math.floor(d / 2) * 1.8))));
    const row = cells[y];
    for (let i = width - 1; i >= seam; i--) {
      row[i] = i - step < seam ? ' ' : row[i - step];
      if (mask) mask[y * width + i] = i - step < seam ? 0 : mask[y * width + i - step];
    }
  }
}

// All patterns are anchored to the same paper coordinates. Adjacent pieces line up.
function texture(ink: string, x: number, y: number, t: number) {
  switch (ink) {
    case 'FADE':
      if (t > 0.85) return y % 2 ? '·' : '─';
      if (t > 0.58) return y % 2 ? '░' : '─';
      return y % 2 ? '▀' : '▄';
    case 'WHITE':
      return '█';
    case 'BLACK':
      return ' ';
    case 'LIGHT':
      return y % 2 ? '▀' : '▄';
    case 'MIST':
      return (x + 2 * y) % 4 === 0 ? '·' : y % 4 === 0 ? '─' : ' ';
    case 'SILK': {
      const band = (y + Math.round(1.4 * Math.sin(x / 8 + y / 6)) + 8) % 4;
      return ['─', ' ', '≈', ' '][band];
    }
    case 'REED':
      return ['│', ' ', '▌', ' ', '│', ' '][x % 6];
    case 'LACE':
      return ['╱  ╲', '╲  ╱', ' ╲╱ ', ' ╱╲ '][y % 4][x % 4];
  }
}

// Directional corners must connect even when the next segment overwrites a vertex.
function corner(x: number, y: number, u: number, v: number) {
  if (y === 0 && u === 0 && x && v) return x < 0 ? (v < 0 ? '┘' : '┐') : v < 0 ? '└' : '┌';
  if (x === 0 && v === 0 && y && u) return u < 0 ? (y < 0 ? '┘' : '┐') : y < 0 ? '└' : '┌';
}

function draw(
  write: Put,
  command: string,
  random: SeededRandom,
  count: number,
  dx: number,
  dy: number,
  axis?: number,
) {
  const put: Put =
    axis === undefined
      ? write
      : (x, y, c) => {
          write(x, y, c);
          if (x !== axis) write(2 * axis - x, y, reflectGlyph(c));
        };
  // Place an upright motif at equal angles around an ellipse.
  const orbit = /^orbit +(-?\d+) +(-?\d+) +(\d+) +(\d+) +(\d+) (.+)$/.exec(command);
  if (orbit) {
    const [cx, cy, rx, ry, n] = orbit.slice(1, 6).map(integer);
    check(count === 1 && n >= 2 && n <= 24 && rx && ry);
    const rows = marks(orbit[6]);
    check(rows.length <= 12 && rows.every((row) => row.length <= 24));
    for (let i = 0; i < n; i++) {
      const angle = (2 * Math.PI * i) / n;
      const x = cx + Math.round(rx * Math.sin(angle));
      const y = cy - Math.round(ry * Math.cos(angle)) - Math.floor(rows.length / 2);
      rows.forEach((row, j) => row.forEach((c, k) => put(x + k - Math.floor(row.length / 2), y + j, c)));
    }
    return;
  }
  const stamp = /^(?:stamp|seal) +(-?\d+) +(-?\d+) (.+)$/.exec(command);
  const [op, ink, ...args] = command.split(/ +/);
  const amount = op === 'scatter' ? integer(args.shift() ?? '') : 1;
  check(amount > 0);
  const points = stamp ? stamp.slice(1, 3).map(integer) : args.map(integer);
  if ((op === 'path' || op === 'fill') && points.length % 2) points.pop();
  const variable = op === 'path' || op === 'fill';
  if (variable)
    check(points.length >= (op === 'fill' ? 6 : 4) && points.length % 2 === 0 && points.length <= 96);
  else if (op === 'curve') check(points.length === 6 || points.length === 8);
  else if (op === 'tiers') check(points.length === 5 || points.length === 6);
  else check(points.length === (stamp ? 2 : ['band', 'wave'].includes(op) ? 5 : 4));

  const auto = ink === 'AUTO';
  const patterned = texture(ink, 0, 0, 0) !== undefined;
  const tiles = marks(stamp ? stamp[3] : auto || patterned ? '─' : ink);
  for (let i = 0; i < count; i++) {
    const p = points.map((v, k) => {
      if (op === 'wave') return k < 2 ? v + i * dx : k === 2 ? v + i * dy : v;
      if (!variable && op !== 'curve' && op !== 'scatter' && k >= 2) return v;
      return v + i * (k % 2 === 0 ? dx : dy);
    });
    const [a, b, c, d, e] = p;
    const ys = p.filter((_, k) => k % 2 === 1);
    const top =
      op === 'oval' || op === 'ring' ? b - d : op === 'wave' ? c - d : op === 'band' ? b : Math.min(...ys);
    const bottom =
      op === 'oval' || op === 'ring'
        ? b + d
        : op === 'wave'
          ? c + d
          : op === 'band'
            ? b + e - 1
            : Math.max(...ys);
    const plot: Plot = (x, y, stroke) => {
      if (x < 0 || x >= width || y < 0 || y >= height) return;
      const row = tiles[y % tiles.length];
      if (!row.length) return;
      const glyph = patterned
        ? texture(ink, x, y, (y - top) / Math.max(1, bottom - top))!
        : auto && stroke
          ? stroke
          : row[x % row.length];
      if (glyph !== ',') put(x, y, glyph);
    };
    if (op === 'seal' && stamp) carve(put, a, b, tiles);
    else if (stamp) tiles.forEach((row, y) => row.forEach((mark, x) => put(a + x, b + y, mark)));
    else if (op === 'curve') {
      // A second control point makes the Bézier cubic. Sample at cell scale.
      let [x, y] = p;
      const steps = Math.max(
        1,
        p.slice(2).reduce((n, v, i) => n + Math.abs(v - p[i]), 0),
      );
      for (let j = 1; j <= steps; j++) {
        const t = j / steps,
          u = 1 - t;
        const sample = (k: number) =>
          Math.round(
            p.length === 6
              ? u * u * p[k] + 2 * t * u * p[k + 2] + t * t * p[k + 4]
              : u * u * u * p[k] + 3 * t * u * u * p[k + 2] + 3 * t * t * u * p[k + 4] + t * t * t * p[k + 6],
          );
        const xx = sample(0),
          yy = sample(1);
        if (xx !== x || yy !== y) segment(x, y, xx, yy, plot);
        x = xx;
        y = yy;
      }
    } else if (variable) {
      if (op === 'fill') {
        polygon(p, plot);
        p.push(a, b);
      }
      for (let j = 2; j < p.length; j += 2) segment(p[j - 2], p[j - 1], p[j], p[j + 1], plot);
      if (auto)
        for (let j = 2; j + 3 < p.length; j += 2) {
          const x = p[j],
            y = p[j + 1];
          const turn = corner(p[j - 2] - x, p[j - 1] - y, p[j + 2] - x, p[j + 3] - y);
          if (turn) put(x, y, turn);
        }
    } else if (op === 'oval' || op === 'ring') ellipse(a, b, c, d, op === 'oval', plot);
    else if (op === 'scatter') {
      check(a <= c && b <= d);
      for (let j = 0; j < amount; j++) plot(random.int(a, c), random.int(b, d));
    } else if (op === 'tiers') terraces(put, patterned ? [texture(ink, 0, 0, 0)!] : tiles[0], p);
    else if (op === 'band') {
      check(e > 0 && e <= height && c >= 0);
      for (let j = 0; j < e; j++) {
        const w = c + d * j;
        if (w < 0) continue;
        for (let x = Math.max(0, a - w); x <= Math.min(width - 1, a + w); x++) plot(x, b + j);
        for (const side of [-1, 1]) {
          put(a + side * (w + 1), b + j, '│');
          put(a + side * (w + 2), b + j, ' ');
        }
      }
    } else if (op === 'wave') {
      check(a <= b && e > 0);
      for (let x = Math.max(0, a); x <= Math.min(width - 1, b); x++)
        plot(x, c + Math.round(d * Math.sin((2 * Math.PI * (x - a)) / e)));
    } else throw new Error('Unknown layer command.');
  }
}

// Keep the failing line index for server-side repair, without including the
// drawing or prompt in the error. Global limits remain hard failures.
export class InvalidCommand extends Error {
  constructor(
    readonly index: number,
    message = 'Invalid layer command.',
  ) {
    super(message);
  }
}

/** Bounded text instructions only. No eval, arbitrary expressions or recursive commands. */
export function renderLayers(
  program: string,
  seed: string,
  size: { width: number; height: number } = { width, height },
) {
  check(program.length <= 24000);
  const commands = program.trim().split(/\r?\n/);
  check(commands.length <= 200);
  const cells: string[][] = Array.from({ length: height }, () => Array(width).fill(' '));
  const random = new SeededRandom(seed);
  // A cut pass may erase earlier marks only. Keep neighbouring strokes of
  // the current layer intact, including multi-line stamps.
  let mask: Uint8Array | undefined;
  const write: Put = (x, y, c) => {
    if (!c || x < 0 || x >= width || y < 0 || y >= height) return;
    cells[y][x] = c;
    if (!mask || c === ' ') return;
    mask[y * width + x] = 1;
    for (let j = Math.max(0, y - 1); j <= Math.min(height - 1, y + 1); j++) {
      for (let k = Math.max(0, x - 2); k <= Math.min(width - 1, x + 2); k++) {
        if (!mask[j * width + k]) cells[j][k] = ' ';
      }
    }
  };
  let budget = 800,
    layers = 0;
  for (const [index, raw] of commands.entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('```')) continue;
    if (/^layer\b/i.test(line)) {
      check(++layers <= 16);
      mask = /^layer +cut\b/i.test(line) ? new Uint8Array(width * height) : undefined;
      continue;
    }
    check(line.length <= 1024);
    if (line.startsWith('split ')) {
      const args = line.split(/ +/).slice(1).map(integer);
      check(args.length === 4);
      split(cells, args, mask);
      continue;
    }
    const repeat = /^repeat +(\d+) +(-?\d+) +(-?\d+) +(.+)$/.exec(line);
    const mirror = /^mirror +(-?\d+) +(.+)$/.exec(line);
    const [count, dx, dy] = repeat ? repeat.slice(1, 4).map(integer) : [1, 0, 0];
    budget -= mirror ? 2 : count;
    check(count >= 1 && count <= 32 && budget >= 0);
    try {
      draw(
        write,
        repeat?.[4] ?? mirror?.[2] ?? line,
        random,
        count,
        dx,
        dy,
        mirror ? integer(mirror[1]) : undefined,
      );
    } catch {
      throw new InvalidCommand(index);
    }
  }
  const lines = cells.slice(0, size.height).map((row) => row.slice(0, size.width).join(''));
  check(layers >= 2 && lines.join('').replace(/ /g, '').length >= 20);
  return { lines, layers };
}
