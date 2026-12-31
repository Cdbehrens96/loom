import { TextGrid } from '../../domain/textGrid';
import { SeededRandom } from '../../utils/seededRandom';
import type { TextTopologyDefinition } from '../topologies';

export type ColonyPart = 'vault' | 'hive' | 'larva' | 'choir' | 'cocoon' | 'crown';

export function drawColonyPart(grid: TextGrid, kind: ColonyPart, seed: string, eye: string, density: number) {
  const r = new SeededRandom(seed);
  const { width, height: h } = grid;
  const c = Math.floor(width / 2);
  const radius = Math.floor((width - 1) / 2);
  const mid = Math.floor(h / 2);
  const stripe = r.pick(['▀', '▄', '▀', '═']);
  const shade = r.pick(['░', '▒', '▓']);
  const at = (x: number, y: number, text: string) => grid.writeText(x - Math.floor(text.length / 2), y, text);
  const pair = (y: number, dx: number, left: string, right = left) => {
    at(c - dx, y, left);
    at(c + dx, y, right);
  };
  const band = (y: number, span: number, ink = stripe) => {
    const edge = Math.min(Math.floor(span * 0.7), r.int(1, 4));
    const half = shade.repeat(edge) + ink.repeat(span - edge);
    at(c, y, half + ink + [...half].reverse().join(''));
  };

  // Faces share a pair of eyes across three scales. Their sockets cut
  // through the horizontal bands to leave a clear black interior.
  function mask(x: number, y: number, size: 1 | 2 | 3) {
    const eyes = size === 1 ? eye + ' ' + eye : '(' + eye + ') (' + eye + ')';
    const teeth = size === 1 ? '┬┬┬' : '╥╥╥╥╥';
    const rows =
      size === 3
        ? ['  .───────.  ', '  ' + eyes + '  ', '    ∴    ', '  ' + teeth + '  ', '  ╰─────╯  ']
        : size === 2
          ? [' ' + eyes + ' ', '   ∴   ', ' ' + teeth + ' ']
          : [' ' + eyes + ' ', ' ' + teeth + ' '];
    for (let i = 0; i < rows.length; i++) at(x, y + i, rows[i]);
  }

  function lattice(top: number, bottom: number, span: number) {
    for (let y = top; y <= bottom; y++) {
      const d = y - top;
      const dx = Math.min(span, Math.min(d + 1, bottom - y + 1) * 2);
      const rising = y < (top + bottom) / 2;
      pair(y, dx, rising ? '/' : '\\', rising ? '\\' : '/');
      if (d % 4 === 2) {
        at(c, y, '+' + '─'.repeat(dx * 2 - 1) + '+');
      } else if (dx > 4) {
        pair(y, Math.max(1, dx - 2 - (d % 4)), '\\', '/');
        pair(y, 2, '│');
      }
      at(c, y, d % 4 === 2 ? '╬' : '│');
    }
  }

  function fringe(start: number, span: number) {
    for (let j = -span; j <= span; j += 2) {
      const drop = Math.max(1, h - start - Math.floor(Math.abs(j) * 0.33) - r.int(0, 2));
      grid.verticalLine(c + j, start, drop, j % 3 ? '│' : ':');
      at(c + j, start + drop - 1, r.pick(['*', '·', '╨', '+']));
    }
  }

  if (kind === 'vault') {
    const cap = Math.min(Math.floor(h * 0.42), radius - 1);
    for (let y = 0; y < h - 2; y++) {
      const dx = Math.min(radius, y + 5, radius - Math.max(0, y - h + 6));
      const slope = y < radius - 5;
      for (let j = 0; j <= 6 && j < dx; j += 3) {
        pair(y, dx - j, slope ? '/' : '│', slope ? '\\' : '│');
      }
      if (y > cap && y % 6 === 0) pair(y, dx - 3, '├──┼──┤');
    }
    for (let y = 0; y < 4; y++) at(c, y, '─'.repeat(7 + y * 2));
    mask(c, 1, 2);
    for (let y = 4; y < cap; y++) pair(y, 2 + Math.floor((y - 4) / 2), '╱', '╲');
    for (let y = cap; y < cap + 2; y++) band(y, radius - 4, shade);
    lattice(cap + 2, h - 3, radius - 5);
    band(h - 2, radius - 1);
    band(h - 1, radius);
  } else if (kind === 'hive') {
    const top = Math.max(5, Math.round(radius * 0.28));
    const levels = Math.min(4, Math.floor(h / 6));
    for (let y = 0; y < h; y++) {
      const span = top + Math.floor(((radius - top) * y) / (h - 1));
      pair(y, span, '╱', '╲');
      if (y > 0 && y % 5 !== 0) band(y, span - 2, y % 4 === 0 ? shade : stripe);
      if (y % 5 === 0) at(c, y, '┌' + '─'.repeat(span * 2 - 1) + '┐');
    }
    for (let level = 0; level < levels; level++) {
      const y = 1 + Math.floor((level * (h - 2)) / levels);
      const span = top + Math.floor(((radius - top) * y) / (h - 1));
      const count = Math.max(1, Math.floor((2 * span - 2) / 8));
      for (let i = 0; i < count; i++) {
        const x = c + (i * 2 - count + 1) * 4;
        grid.rectangularBorder({ x: x - 3, y, width: 7, height: 4 });
        mask(x, y + 1, 1);
      }
    }
  } else if (kind === 'choir') {
    const count = Math.max(2, Math.floor(width / 11));
    for (let i = 0; i < count; i++) {
      const x = Math.floor(((i + 0.5) * width) / count);
      const y = r.int(0, h - 8);
      at(x, y, '/\\   /\\');
      at(x, y + 1, '/  ───  \\');
      for (let j = 2; j <= 5; j++) at(x, y + j, j % 2 ? '▓▀▀▀▀▀▀▀▓' : '░▄▄▄▄▄▄▄░');
      mask(x, y + 2, 1);
      for (let j = y + 6; j < h - 1; j++) at(x, j, j % 3 ? '│││' : '/│\\');
      at(x, h - 1, '──┴──');
    }
    grid.horizontalLine(0, h - 1, width, '═');
  } else {
    const end = kind === 'crown' ? Math.floor(h * 0.58) : kind === 'cocoon' ? h - 2 : Math.floor(h * 0.74);
    const widest = Math.floor(end * (kind === 'crown' ? 0.7 : 0.46));
    const hollow = kind === 'cocoon';
    for (let y = 0; y <= end; y++) {
      const d = y < widest ? y / widest : (end - y) / (end - widest);
      const span = Math.max(2, Math.round((radius - 2) * (0.28 + 0.72 * d)));
      const rising = y < widest;
      pair(y, span + 2, rising ? '/' : '\\', rising ? '\\' : '/');
      if (hollow && y > 2 && y < end - 2) {
        const wing = Math.max(1, Math.floor(span * 0.3));
        pair(y, span - Math.ceil(wing / 2), (y % 4 ? stripe : shade).repeat(wing));
      } else {
        band(y, span, y % 5 === 0 ? shade : stripe);
      }
    }
    if (hollow) lattice(2, end - 2, Math.floor(radius * 0.55));
    const big = end >= 10 && radius >= 9;
    mask(c, Math.max(0, widest - (big ? 2 : 1)), big ? 3 : 2);
    if (end < h - 1) fringe(end + 1, Math.floor(radius * 0.55));
    if (kind === 'crown' && h > 17) mask(c, mid + 2, 1);
  }

  // Broken trails of spores fall into the unoccupied outer margins.
  for (let x = 0; x < width; x++) {
    const depth = r.int(0, Math.ceil(h * 0.24));
    for (let y = h - depth; y < h; y++) {
      if (grid.readCell(x, y) === ' ' && Math.abs(x - c) > radius * 0.62 && r.bool(density * 0.55))
        grid.writeCell(x, y, r.pick(['·', '░', '·', ':', '▄']));
    }
  }
}

// Run the cables up to the first solid cell on each side, so they cross
// gutters without erasing the interior detail of either structure.
export function connectColony(grid: TextGrid, topology: TextTopologyDefinition) {
  for (const { cell, fromId } of topology.relationships) {
    const from = topology.regions.find((p) => p.id === fromId);
    if (!cell || !from) continue;
    const horizontal = from.x + from.width === cell.x;
    for (const sign of [-1, 1]) {
      for (let i = 1; i <= (horizontal ? 20 : 8); i++) {
        const x = cell.x + (horizontal ? sign * i : 0);
        const y = cell.y + (horizontal ? 0 : sign * i);
        if (grid.readCell(x, y) !== ' ') break;
        grid.writeCell(x, y, horizontal ? '─' : '│');
      }
    }
  }
}
