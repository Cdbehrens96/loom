import type { PrintStyle } from '../domain/printStyle';
import { QUILT_SIZE } from '../domain/format';
import type { SeededRandom } from '../utils/seededRandom';
import { reflectGlyph } from './layers';

type Grid = string[][];
// Redraw small impressions on the same character grid. Keep the original
// strokes at native size. In reduced copies, combine ink across each cell's
// footprint so that fine outlines never fall between samples.
export function fit(source: Grid, width: number, height: number) {
  const sw = source[0].length,
    sh = source.length;
  const scale = Math.min(width / sw, height / sh);
  if (scale >= 1) return source;
  const cols = Math.max(1, Math.round(sw * scale)),
    rows = Math.max(1, Math.round(sh * scale));
  return Array.from({ length: rows }, (_, j) =>
    Array.from({ length: cols }, (_, i) => {
      const left = Math.floor((i * sw) / cols),
        right = Math.floor(((i + 1) * sw) / cols);
      const top = Math.floor((j * sh) / rows),
        bottom = Math.floor(((j + 1) * sh) / rows);
      let ink = 0,
        solid = 0,
        first = ' ',
        joint = '';
      for (let y = top; y < bottom; y++)
        for (let x = left; x < right; x++) {
          const c = source[y][x];
          if (c === ' ') continue;
          if (!ink) first = c;
          if (/[█▓▀▄▌▐▒]/.test(c)) solid++;
          if (/[┌┐└┘┬┴├┤┼╭╮╰╯]/.test(c)) joint = c;
          ink++;
        }
      const area = (right - left) * (bottom - top);
      if (!ink || area === 1) return first;
      if (solid) return solid / area > 0.65 ? '█' : solid / area > 0.32 ? '▒' : '░';
      if (scale > 0.52) return joint || first;
      if (ink === 1 && area <= 6) return first;
      const value = ink / area;
      return value > 0.8
        ? '▓'
        : value > 0.52
          ? '▒'
          : value > 0.35
            ? '░'
            : value > 0.19
              ? '∴'
              : value > 0.09
                ? '·'
                : '.';
    }),
  );
}

function mirror(rows: Grid) {
  return rows.map((row) => row.slice().reverse().map(reflectGlyph));
}

type Tone = (mark: string) => string;
const shadow: Tone = (c) => (c === ' ' ? ' ' : /[█▓▒▀▄]/.test(c) ? '▒' : /[░∴]/.test(c) ? '░' : '·');
const bright: Tone = (c) => (c === ' ' ? ' ' : /[·.']/.test(c) ? '·' : /[█▓▒▀▄]/.test(c) ? '█' : '▀');

export function composePrint(
  style: PrintStyle,
  source: Grid,
  pieces: Grid[],
  random: SeededRandom,
  { canvasWidth: w, canvasHeight: h }: { canvasWidth: number; canvasHeight: number } = QUILT_SIZE,
) {
  // Proportions are set for the standard plate. Scale them, but not the
  // one- or two-cell margins, so every resolution shares a composition.
  const n = (cells: number) => Math.round((cells * w) / QUILT_SIZE.canvasWidth);
  const plate = Array.from({ length: h }, () => Array<string>(w).fill(' '));
  const flip = random.bool();
  const main = pieces.length > 1 && random.bool(0.8) ? pieces[0] : source;
  const other = pieces[1] ?? main;
  function mark(x: number, y: number, c: string) {
    if (x >= 0 && y >= 0 && x < w && y < h) plate[y][x] = c;
  }
  function line(y: number, left: number, right: number, c = '─') {
    for (let x = left; x <= right; x++) mark(x, y, c);
  }
  function print(rows: Grid, left: number, top: number, tone?: Tone) {
    rows.forEach((row, y) =>
      row.forEach((c, x) => {
        if (c !== ' ') mark(x + left, y + top, tone ? tone(c) : c);
      }),
    );
  }
  const center = (span: number) => Math.floor((w - span) / 2);
  // Knock out a narrow margin around a subject, including the spaces inside
  // its silhouette. The rest of the background remains continuous.
  function reserve(rows: Grid, left: number, top: number) {
    rows.forEach((row, j) => {
      const lo = row.findIndex((c) => c !== ' ');
      if (lo < 0) return;
      const hi = row.join('').trimEnd().length;
      for (let y = top + j - 1; y <= top + j + 1; y++) line(y, left + lo - 2, left + hi + 1, ' ');
    });
  }
  switch (style) {
    case 'Quiet': {
      const study = fit(main, random.int(n(38), n(64)), random.int(n(18), n(28)));
      const left = random.int(n(13), Math.floor((w - study[0].length) / 2));
      const top = random.int(n(6), h - study.length - n(14));
      const water = top + study.length + 2;
      print(study, left, top);
      if (random.bool(0.7)) {
        line(water, left - n(5), left + study[0].length + random.int(n(6), n(19)));
        for (let j = 0; j < Math.min(study.length, h - water - 2); j++) {
          if (j % 3 === 2) continue;
          const dx = random.int(-j, j);
          study[study.length - 1 - j].forEach((c, i) => {
            if (c !== ' ') mark(left + i + dx, water + j + 1, j < 3 ? '─' : '·');
          });
        }
      }
      break;
    }
    case 'Offset': {
      // A descending pair or a diagonal procession of silhouettes.
      if (random.bool()) {
        const a = fit(main, random.int(n(68), n(88)), random.int(n(30), n(41)));
        const depth = random.int(2, 4);
        const dx = Math.floor((w - 8 - a[0].length) / depth);
        const dy = Math.floor((h - 8 - a.length) / depth);
        for (let i = depth; i >= 0; i--) {
          const x = 4 + i * dx,
            y = h - 4 - a.length - i * dy;
          reserve(a, x, y);
          print(a, x, y, i === 0 ? undefined : i === depth ? bright : shadow);
        }
        break;
      }
      const a = fit(main, random.int(n(64), n(81)), random.int(n(36), n(47)));
      const b = fit(mirror(other), w - a[0].length - n(12), random.int(n(14), n(23)));
      const up = random.bool();
      const left = random.int(2, 6),
        right = w - 4 - b[0].length;
      const top = up ? 4 : h - 4 - a.length;
      const end = up ? h - 5 - b.length : 5;
      const dx = random.int(n(4), n(9)),
        dy = up ? n(3) : -n(3);
      print(a, left + dx, top + dy, shadow);
      reserve(a, left, top);
      print(a, left, top);
      print(b, right, end, random.bool() ? bright : undefined);
      const track = up ? end - 3 : end + b.length + 2;
      line(track, left + a[0].length + 3, w - 3);
      const rail = right + Math.floor(b[0].length / 2);
      for (let i = 1; i < n(16); i++) mark(rail, track + (up ? -i : i), i % 4 ? '│' : '┼');
      break;
    }
    case 'Sequence': {
      const cols = random.pick([2, 3, 4]);
      const rows = cols === 2 ? 2 : random.int(1, 2);
      const cellW = w / cols,
        cellH = h / rows;
      const rise = random.int(n(2), n(6));
      const reel = pieces.length > 1 && random.bool();
      const grow = random.bool(),
        alternate = random.bool();
      const phase = random.range(0, Math.PI * 2);
      for (let i = 0; i < cols * rows; i++) {
        const t = i / (cols * rows - 1);
        const frac = grow ? 0.32 + 0.68 * t : 0.56 + 0.44 * Math.sin(Math.PI * t);
        const original = reel ? pieces[i % pieces.length] : main;
        const study = fit(original, Math.round((cellW - 4) * frac), Math.round((cellH - 6) * frac));
        const left = Math.floor(((i % cols) + 0.5) * cellW - study[0].length / 2);
        const slack = (cellH - study.length) / 2 - 1;
        const drift = Math.min(slack, rise) * Math.sin(phase + t * Math.PI * 2);
        const top = Math.floor((Math.floor(i / cols) + 0.5) * cellH - study.length / 2 + drift);
        const tone = t < 0.2 ? shadow : t > 0.8 ? bright : undefined;
        print(alternate && i % 2 ? mirror(study) : study, left, top, tone);
      }
      break;
    }
    case 'Perspective': {
      if (random.bool()) {
        // A sightline through a series of rectangular apertures.
        const vx = random.int(n(43), n(77)),
          vy = random.int(n(20), n(40));
        const scale = random.range(0.34, 0.53);
        const frameCount = random.int(3, 6);
        for (let i = 0; i <= frameCount; i++) {
          const t = scale ** (i / frameCount);
          const left = Math.round(vx * (1 - t) + 2 * t),
            right = Math.round(vx + (w - 3 - vx) * t);
          const top = Math.round(vy * (1 - t) + t),
            bottom = Math.round(vy + (h - 2 - vy) * t);
          line(top, left, right);
          line(bottom, left, right);
          for (let j = top; j <= bottom; j++) {
            mark(left, j, '│');
            mark(right, j, '│');
          }
          for (const x of [left, right]) for (const y of [top, bottom]) mark(x, y, '┼');
          if (i === frameCount) {
            const view = fit(main, right - left - 6, bottom - top - 3);
            print(
              view,
              Math.floor((left + right - view[0].length + 1) / 2),
              Math.floor((top + bottom - view.length + 1) / 2),
            );
          }
        }
        for (const x of [2, w - 3])
          for (const y of [1, h - 2]) {
            const steps = Math.abs(vx - x);
            for (let i = 0; i < steps * (1 - scale); i++) {
              const u = x + i * Math.sign(vx - x),
                v = Math.round(y + ((vy - y) * i) / steps);
              if (plate[v][u] === ' ') mark(u, v, (vy - y) * (vx - x) > 0 ? '╲' : '╱');
            }
          }
        break;
      }
      const horizon = random.int(n(11), n(26));
      const vanish = random.int(n(99), n(114));
      const count = random.int(3, 5);
      const ratio = random.range(0.46, 0.56);
      // Diminishing intervals and a ground plane share one vanishing point.
      const pitch = random.int(n(24), n(45));
      for (let x = -n(170); x <= n(270); x += pitch) {
        for (let y = horizon + 2; y < h - 1; y++) {
          const u = Math.round(vanish + ((x - vanish) * (y - horizon)) / (h - 1 - horizon));
          mark(u, y, x > vanish ? '╲' : '╱');
        }
      }
      let last: number = h;
      for (let z = 1; z > 0.06; z *= 0.65) {
        const y = horizon + Math.floor(z * (h - 1 - horizon));
        if (last - y > 1) line(y, 2, w - 3, z > 0.4 ? '─' : '·');
        last = y;
      }
      line(horizon, 2, w - 3);
      const span = Math.floor((vanish - 3) * (1 - ratio)) - 3;
      for (let i = count - 1; i >= 0; i--) {
        const z = ratio ** i;
        const base = horizon + Math.floor(z * (h - n(7) - horizon));
        const study = fit(main, Math.max(4, Math.round(z * span)), Math.max(3, Math.round(n(46) * z)));
        const left = Math.round(vanish + (3 - vanish) * z);
        const top = base - study.length;
        for (let y = top - 1; y <= base; y++) line(y, left - 1, left + study[0].length, ' ');
        print(study, left, top, i === count - 1 ? bright : undefined);
        line(base, left - 1, left + study[0].length, '═');
      }
      break;
    }
    case 'Monument': {
      const doubled = random.bool();
      const tower = fit(main, doubled ? random.int(n(36), n(50)) : random.int(n(65), n(89)), random.int(n(38), n(46)));
      const edge = center(doubled ? tower[0].length * 2 + 4 : tower[0].length);
      const base = random.int(n(49), n(52)),
        top = base - tower.length;
      const pitch = random.int(Math.max(3, n(4)), Math.max(3, n(8)));
      const arch = random.bool();
      // Twin figures flank a vertical beam or a single impression rises
      // between stepped pillars.
      if (doubled) {
        const crown = fit(other, random.int(n(37), n(66)), Math.max(1, top - 6));
        if (top > n(10)) print(crown, center(crown[0].length), top - 3 - crown.length);
        const beam = random.pick(['║', '░', '│']);
        for (let y = Math.max(2, top - 2); y < base; y++) {
          mark(w / 2 - 1, y, beam);
          mark(w / 2, y, beam);
        }
        print(mirror(tower), w - edge - tower[0].length, top);
      } else
        for (let x = 4; x < edge - 2; x++) {
          const depth = Math.floor((edge - x) / pitch);
          const start = arch ? Math.max(2, top - 3) + depth * 2 : 5 + Math.floor(x / pitch) * 2;
          const slot = (edge - x) % pitch;
          for (let y = start; y < base - depth; y++) {
            const c =
              y === start || y === base - depth - 1
                ? '═'
                : slot === 0
                  ? '│'
                  : slot === 1
                    ? '░'
                    : y % 7 === 0
                      ? '─'
                      : ' ';
            mark(x, y, c);
            mark(w - 1 - x, y, reflectGlyph(c));
          }
          if (arch && slot === 0 && start > 1) line(start - 1, x, w - 1 - x, '─');
        }
      if (!doubled) reserve(tower, edge, top);
      print(tower, edge, top);
      for (let j = 0; j < 4; j++) {
        const inset = Math.max(n(3), edge + n(4) - j * n(5));
        line(base + 1 + j * 2, inset, w - inset - 1, j === 0 ? '▀' : '─');
      }
      break;
    }
    case 'Woodcut': {
      const block = fit(main, random.int(n(73), n(116)), random.int(n(38), n(56)));
      const left = center(block[0].length),
        top = Math.floor((h - block.length) / 2);
      const period = random.int(Math.max(4, n(6)), Math.max(4, n(14))),
        phase = random.range(0, 6);
      const kind = random.int(0, 3);
      const radius = random.int(n(36), n(58));
      const cx = random.int(n(39), n(81)),
        cy = random.int(n(20), n(40));
      const diagonal = random.bool() ? 1 : -1;
      const reverse = random.bool();
      for (let y = 2; y < h - 2; y++)
        for (let x = 2; x < w - 2; x++) {
          const a = x - cx,
            b = 2 * (y - cy),
            r = Math.hypot(a, b);
          const band = [r, b + n(6) * Math.sin(x / n(15) + phase), a + b * diagonal, Math.abs(a) + Math.abs(b)][
            kind
          ];
          const t = Math.cos((band * 2 * Math.PI) / period + phase);
          const c = block[y - top]?.[x - left] ?? ' ';
          // Carve bright bands through broad inked surfaces. Leave faces and
          // linework intact, with a thin black keyline against the background.
          if (reverse && r < radius) {
            if (c === ' ') mark(x, y, t > 0.5 ? '▓' : t > -0.5 ? '▒' : '░');
            else if (/[░▒▓█▄▀▌▐]/.test(c)) mark(x, y, t > 0.3 ? ' ' : '·');
            else mark(x, y, c);
          } else if (c !== ' ') {
            const solid = /[░▒▓█▄▀▌▐]/.test(c);
            mark(x, y, solid ? (t > 0.22 ? '█' : t > -0.5 ? '▒' : '─') : c);
          } else if (r < radius && t > 0.15) {
            const near = block
              .slice(Math.max(0, y - top - 1), Math.max(0, y - top + 2))
              .some((row) =>
                row.slice(Math.max(0, x - left - 2), Math.max(0, x - left + 3)).some((mark) => mark !== ' '),
              );
            if (!near) mark(x, y, t > 0.75 ? '▀' : '░');
          }
        }
      break;
    }
  }
  return flip ? mirror(plate) : plate;
}
