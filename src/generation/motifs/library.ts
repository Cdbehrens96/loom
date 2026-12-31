import { SeededRandom } from '../../utils/seededRandom';
import { TextGrid } from '../../domain/textGrid';

export type Motif =
  | 'moth'
  | 'beacon'
  | 'peaks'
  | 'forest'
  | 'gate'
  | 'moon'
  | 'village'
  | 'loom'
  | 'memory'
  | 'walker'
  | 'bell'
  | 'tide'
  | 'orb'
  | 'spores'
  | 'shrine'
  | 'birds'
  | 'relay'
  | 'roots'
  | 'pilgrims'
  | 'crystal';

const mirror: Record<string, string> = {
  '╱': '╲',
  '╲': '╱',
  '╮': '╭',
  ')': '(',
  '┌': '┐',
  '└': '┘',
  '/': '\\',
  '\\': '/',
  '(': ')',
  '[': ']',
  '<': '>',
  '╭': '╮',
  '╰': '╯',
};
function reflect(left: string, core: string) {
  return (
    left +
    core +
    [...left]
      .reverse()
      .map((c) => mirror[c] ?? c)
      .join('')
  );
}

/** Draw into a private interior. Width and height control the number of
 * ribs, storeys, branches, etc. The text itself is never rescaled. */
export function drawMotif(grid: TextGrid, kind: Motif, seed: string, face: string, density: number) {
  const r = new SeededRandom(seed);
  const { width: w, height: h } = grid;
  const cx = Math.floor(w / 2),
    cy = Math.floor(h / 2);
  const half = Math.floor((w - 1) / 2);
  const put = (x: number, y: number, s: string) => grid.writeText(x, y, s);
  const center = (y: number, s: string, x = cx) => put(x - Math.floor(s.length / 2), y, s);
  const stamp = (x: number, y: number, lines: string[]) => lines.forEach((line, i) => center(y + i, line, x));
  const repeat = (s: string, n: number) => s.repeat(Math.ceil(n / s.length)).slice(0, n);
  const dark = density > 0.6;
  const shade = r.pick(dark ? ['▓', '▒', '█'] : ['.', ':', '░']);
  const wave = r.pick(['~', '≈', '⌁', '∿']);
  const star = r.pick(['+', '*', '✦', '·']);
  const small = h < 8 || w < 15;
  if (small) {
    stamp(cx, cy - 1, [' /\\ ', '(' + face + ')', '/_||_\\']);
    return;
  }

  function mountains(trees: boolean) {
    const level = h - 2;
    const count = Math.max(1, Math.round(w / (trees ? 9 : 15)));
    for (let i = 0; i < count; i++) {
      const x = Math.floor((w * (i + 0.5)) / count);
      const size = Math.min(x, w - 1 - x, level - 1, r.int(4, Math.min(h, trees ? 9 : 15)));
      const floor = level - (trees ? 1 : 0);
      for (let j = 0; j < size; j++) {
        const width = trees ? 1 + Math.floor(j / 2) + (j % 2) : j + 1;
        const inside = trees
          ? repeat(dark ? '/|' : ' /', width - 1)
          : j < size / 3
            ? repeat('/\\', width - 1)
            : repeat('  . ', width - 1);
        center(floor - size + j, reflect('/' + inside, trees ? '│' : ' '), x);
      }
      if (trees) stamp(x, floor, ['║', '╨']);
      else center(floor - 1, repeat('/\\', 2 * size - 1), x);
    }
    center(level + 1, repeat(wave + wave + ' ' + wave, w));
  }

  switch (kind) {
    case 'relay': {
      // A chain of paired terminals carrying a pulse across a common bus.
      const count = Math.max(1, Math.floor(w / 14));
      const spacing = w / count;
      const bus = h - 2;
      grid.horizontalLine(1, bus, w - 2);
      for (let i = 0; i < count; i++) {
        const x = Math.floor((i + 0.5) * spacing);
        const y = r.int(0, h - 8);
        const value = r.pick(['▌▌▌', '┼─┼', '╱╲╱', '101']);
        stamp(x, y, [
          '╭───╮ ╭───╮',
          '│' + face + '│ │' + face + '│',
          '╰─┬─╯ ╰─┬─╯',
          '╰──┬──╯',
          '┌─┴─┐',
          '┤' + value + '├',
          '└─┬─┘',
        ]);
        grid.verticalLine(x, y + 7, bus - y - 7);
        center(bus, i === count - 1 ? '┴' : '┴─→', x + (i === count - 1 ? 0 : 1));
      }
      break;
    }
    case 'crystal': {
      const step = r.pick([1, 2, 3]);
      const radius = Math.min(Math.floor((h - 1) / 2), half - 1);
      const edge = r.pick(['╱', '/', '·']);
      for (let i = -radius; i <= radius; i++) {
        const span = radius - Math.abs(i);
        const ribs = repeat(edge + ' '.repeat(step), span);
        const left = i < 0 ? ribs : ribs.replaceAll('/', '\\').replaceAll('╱', '╲');
        center(cy + i, reflect(left, i === 0 ? face : Math.abs(i) === radius ? '+' : '│'));
      }
      for (const side of [-1, 1]) {
        for (let i = 3; i < Math.min(cy, half); i += 2) {
          put(cx + side * i, cy - i, '·');
          put(cx + side * i, cy + i, '·');
        }
      }
      break;
    }
    case 'roots': {
      const step = Math.max(5, Math.floor(w / 5));
      for (let start = 3; start < w - 2; start += step) {
        let x = start;
        const stop = r.int(cy + 1, h - 1);
        for (let y = 0; y < stop; y++) {
          const drift = r.pick([-1, 0, 0, 1]);
          const next = Math.min(start + 2, Math.max(start - 2, x + drift));
          put(x, y, next === x ? '│' : next > x ? '╰╮' : '╯');
          if (next < x) put(next, y, '╭');
          x = next;
        }
        put(x, stop, r.pick(['*', '∆', '+', '∴']));
      }
      grid.horizontalLine(0, 0, w, '═');
      center(0, '[' + face + ']');
      break;
    }
    case 'pilgrims': {
      const n = Math.max(1, Math.floor(w / 12));
      const trail = r.bool() ? '/ \\' : '│ │';
      for (let i = 0; i < n; i++) {
        const x = Math.floor(((i + 0.5) * w) / n);
        const y = r.int(0, h - 8);
        stamp(x, y, [i % 2 ? '\\|/' : '✦', '╭───╮', '│' + face + '│', '╰─┬─╯', '╭─┼─╮', '│ │ │']);
        grid.verticalLine(x, y + 6, h - y - 8);
        center(h - 2, i % 2 ? trail : '/│\\', x);
      }
      grid.horizontalLine(0, h - 1, w, '─');
      break;
    }
    case 'forest':
    case 'peaks':
      mountains(kind === 'forest');
      break;
    case 'moon':
    case 'orb': {
      const radius = Math.min(half, h - 3);
      const phase = r.range(-0.6, 0.6);
      for (let y = -Math.floor(radius / 2); y <= Math.floor(radius / 2); y++) {
        const span = Math.floor(Math.sqrt(radius ** 2 - (2 * y) ** 2));
        for (let x = -span; x <= span; x++) {
          const rim = span - Math.abs(x);
          const lit = kind === 'moon' ? x > span * phase : rim < radius * 0.35;
          const tone = rim < 1 ? '█' : rim < 3 ? '▓' : shade;
          if (lit || rim === 0) put(cx + x, cy + y, y % 3 ? tone : '─');
        }
      }
      center(cy, reflect('─'.repeat(half - 3) + '(', ' ' + face + ' '));
      center(cy - 1, '  .─.  ');
      center(cy + 1, "  '─'  ");
      break;
    }
    case 'moth': {
      const n = Math.min(cy - 1, half - 2, 12);
      const stripe = r.pick(['/\\', '=.', shade + ':', '│/']);
      center(cy - n, '\\   /');
      for (let y = 1 - n; y < n; y++) {
        const q = Math.abs(y) / n;
        const span = Math.round((half - 4) * Math.sin(q * Math.PI * 0.83) * (y > 0 ? 0.72 : 1));
        const edge = Math.abs(y) === n - 1 ? '_' : y < 0 ? '/' : '\\';
        const wing = edge + repeat(stripe, span);
        const eye = Math.abs(y) === Math.floor(n * 0.55) && span >= 4;
        center(cy + y, reflect((eye ? wing.slice(0, -4) + '(*) ' : wing) + '(', y === 0 ? face : y % 2 ? '═' : '│'));
      }
      break;
    }
    case 'gate': {
      const rings = Math.min(Math.floor((w - 7) / 4), Math.floor((h - 3) / 2));
      for (let i = 0; i < rings; i++) {
        const dx = 3 + 2 * i,
          dy = 1 + i;
        grid.rectangularBorder(
          { x: cx - dx, y: cy - dy, width: dx * 2 + 1, height: dy * 2 + 1 },
          dark && i % 2 ? 'double' : 'single',
        );
      }
      center(cy, face);
      break;
    }
    case 'walker': {
      const eyes = r.int(2, Math.min(half - 3, 6));
      const a = ' '.repeat(eyes);
      const start = Math.max(0, cy - 6);
      stamp(cx, start, [
        reflect('╭─╮', a + ' ' + a),
        reflect('│' + face[0] + '│', a + ' ' + a),
        reflect('│ │', a + ' ' + a),
        reflect('│ ╰' + '─'.repeat(eyes), '─'),
        reflect('│  ' + a, face[1]),
        reflect('╰──' + '─'.repeat(eyes), '┬'),
      ]);
      const legs = Math.min(h - start - 7, half - 1);
      for (let i = 0; i < legs; i++) center(start + 6 + i, reflect('/' + ' '.repeat(i), '│'));
      center(start + 6 + legs, reflect('╱' + ' '.repeat(legs), '╨'));
      break;
    }
    case 'bell':
    case 'spores': {
      const cap = Math.min(half, h - 4, 18);
      const base = Math.max(3, cy - 1);
      for (let i = 0; i <= Math.floor(cap / 2); i++) {
        const span = Math.floor(Math.sqrt(cap * cap - 4 * i * i));
        center(base - i, repeat(i % 2 ? shade + shade + '·' : '▀', span * 2 + 1));
      }
      center(base - 1, '( ' + face + ' )');
      center(base, repeat('▄▀', cap * 2 + 1));
      for (let i = 1; base + i < h; i++) {
        if (kind === 'spores') center(base + i, i + base === h - 1 ? '_/|||\\_' : '│:│');
        else
          for (let j = 2 - cap; j < cap; j += 3) {
            if (i + base + Math.abs(j) / 3 < h) put(cx + j, base + i, ['(', '|', ')', '|'][(i + j + cap) % 4]);
          }
      }
      break;
    }
    case 'village': {
      for (let x = 0; x + 6 < w; x += 7) {
        const top = r.int(1, h - 7);
        stamp(x + 3, top, ['+', '/^\\', '/___\\', '│' + face + '│']);
        for (let y = top + 4; y < h - 1; y++) put(x + 1, y, r.pick(['│: :│', '│ ░ │', '│╭╮ │', '│   │']));
      }
      grid.horizontalLine(0, h - 1, w, '═');
      break;
    }
    case 'shrine':
    case 'beacon': {
      const roof = Math.min(Math.floor(h / 2), h - 5, half - 1, 10);
      const base = kind === 'shrine' ? roof + 1 : 5;
      if (kind === 'shrine') {
        center(0, '✦');
        for (let i = 0; i < roof; i++) center(i + 1, reflect('/' + repeat('/ ', i), '│'));
        center(base, '═'.repeat(roof * 2 + 3));
      } else {
        stamp(cx, 0, ['\\ | /', '.─┴─.', reflect('─'.repeat(half - 4) + '[ ', face), "'─┬─'", '/│\\']);
      }
      for (let y = base + 1; y < h - 1; y++) {
        const span = kind === 'shrine' ? roof - 1 : 1 + Math.floor(((y - base) * (half - 2)) / (h - base));
        if (span > 3 && y % 5 === 0 && (dark || h > 18)) {
          center(y, reflect('├' + '─'.repeat(span), '┼'));
          continue;
        }
        const lattice = dark && span > 3 && y % 5 < 3;
        center(y, reflect((kind === 'shrine' ? '║' : '/') + repeat(lattice ? '╲╱' : ' ', span), y % 3 ? '│' : '┼'));
      }
      if (kind === 'shrine') center(h - 3, '[' + face + ']');
      else center(base, '/ │ \\');
      center(h - 1, repeat('_─', w));
      break;
    }
    case 'loom':
    case 'memory': {
      const cols = Math.floor((w - 3) / 4);
      const modulus = r.pick([5, 7, 9, 11]);
      const shift = r.int(1, 4);
      for (let i = 0; i < h; i++) {
        const out = i === 0 || i === h - 1;
        const edge = i === 0 ? '┌' : i === h - 1 ? '└' : '│';
        let line = '';
        for (let x = -cols; x <= cols; x++) {
          const bit = (x * x + shift * i * i + (i >> 1)) % modulus < modulus * 0.45;
          line += out ? '──' : kind === 'memory' ? (bit ? '1│' : '0│') : bit !== (i % 2 === 0) ? shade + '╱' : '╲·';
        }
        center(i, edge + line.slice(1) + (i === 0 ? '┐' : i === h - 1 ? '┘' : '│'));
      }
      center(cy, '┤ ' + face + ' ├');
      break;
    }
    case 'tide':
    case 'birds': {
      const boats = kind === 'tide';
      const flock = boats ? ['   |   ', '  /|   ', ' /_|\\  ', '\\=====/', wave.repeat(7)] : ['__    __', "  '\\/'  "];
      const step = boats ? 16 : 11;
      for (let x = 5; x < w - 4; x += step) {
        const y = r.int(0, h - flock.length - 2);
        stamp(x, y, flock);
        if (boats) center(y + flock.length, wave.repeat(11), x);
      }
      for (let y = h - 2; y < h; y++) center(y, repeat(wave.repeat(r.int(2, 6)) + '  ', w));
      break;
    }
  }

  // Keep the negative space inside silhouettes clean. Scatter stars only
  // outside each scanline's contour, leaving a one-cell halo.
  grid.toLines().forEach((line, y) => {
    const first = line.search(/\S/),
      last = line.trimEnd().length;
    for (let x = 0; x < w; x++) {
      if ((first < 0 || x < first - 1 || x > last) && r.bool(density * 0.055)) put(x, y, r.pick([star, "'", '.', '+']));
    }
  });
}
