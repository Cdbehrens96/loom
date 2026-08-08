import type { CompositionGenome, QuiltPalette } from '../domain/types';
import { deriveSeed, hashSeed, SeededRandom } from '../utils/seededRandom';

const DENSITY_TABLE: Record<string, number> = {
  ' ': 0, '.': 0.08, '·': 0.1, "'": 0.1, '`': 0.12, ':': 0.16, '⠂': 0.14, '⠄': 0.16, ',': 0.18, '-': 0.25, '_': 0.25, '~': 0.28, '⌁': 0.3, '∿': 0.3, '+': 0.45, '=': 0.48, '|': 0.5, '│': 0.52, '─': 0.52, '/': 0.48, '\\': 0.48, '╱': 0.5, '╲': 0.5, '[': 0.5, ']': 0.5, 'o': 0.38, 'x': 0.5, '*': 0.58, '✦': 0.7, '#': 0.76, '%': 0.82, '░': 0.36, '▒': 0.55, '▓': 0.74, '█': 1, '▀': 0.72, '▄': 0.72, '▌': 0.72, '▐': 0.72, '┌': 0.56, '┐': 0.56, '└': 0.56, '┘': 0.56, '┼': 0.62, '╬': 0.72, '═': 0.58, '║': 0.58, '╳': 0.72, '⟡': 0.72, '⎔': 0.72, '⌾': 0.72, '⊙': 0.72, '→': 0.42, '↔': 0.42, '↺': 0.42, '≈': 0.34, '≠': 0.55, '⇌': 0.52,
};

export function glyphDensity(glyph: string): number {
  if (glyph === ' ') return 0;
  if (DENSITY_TABLE[glyph] !== undefined) return DENSITY_TABLE[glyph];
  if (/^[A-Z]$/.test(glyph)) return 0.55;
  if (/^[a-z0-9]$/.test(glyph)) return 0.42;
  return 0.5;
}

function hsl(hue: number, saturation: number, lightness: number): string {
  return `hsl(${Math.round((hue + 360) % 360)} ${Math.round(saturation * 100)}% ${Math.round(lightness * 100)}%)`;
}

export function buildPresentationPalette(seed: string, base: QuiltPalette, genome: CompositionGenome): QuiltPalette {
  const random = new SeededRandom(deriveSeed(seed, 'presentation-palette'));
  const dna = genome.palette;
  const backgroundHue = (dna.hue + random.range(-12, 12) + 360) % 360;
  const background = hsl(backgroundHue, Math.min(0.22, dna.chroma * 0.42), 0.045 + random.range(0, 0.025));
  const size = dna.mode === 'monochrome' ? 1 : Math.max(2, Math.min(8, dna.size));
  const colors = Array.from({ length: size }, (_, index) => {
    const progress = size === 1 ? 1 : index / (size - 1);
    const hue = dna.hue + Math.sin(progress * Math.PI) * dna.span + random.range(-3, 3);
    const saturation = Math.min(0.88, dna.chroma * (0.55 + progress * 0.55));
    const lightness = dna.direction === 'inverted' ? 0.78 - progress * 0.37 : dna.lightness - 0.2 + progress * 0.34;
    return hsl(hue, saturation, Math.max(0.24, Math.min(0.9, lightness)));
  });
  return { ...base, background, void: background, foreground: colors[0], accent: colors[Math.min(1, colors.length - 1)], muted: colors[Math.floor(colors.length / 2)], colors, mode: dna.mode, density: DENSITY_TABLE, paletteId: `P${hashSeed(`${seed}:${dna.hue}:${size}`).toString(16).slice(0, 4)}` };
}

export function colorForGlyph(glyph: string, palette: QuiltPalette): string {
  const colors = palette.colors.length ? palette.colors : [palette.foreground];
  if (colors.length === 1) return colors[0];
  const index = Math.max(0, Math.min(colors.length - 1, Math.round(glyphDensity(glyph) * (colors.length - 1))));
  return colors[index];
}

export type TextRun = { text: string; color: string };

export function lineToColorRuns(line: string, palette: QuiltPalette): TextRun[] {
  const runs: TextRun[] = [];
  for (const glyph of [...line]) {
    const color = colorForGlyph(glyph, palette);
    const last = runs[runs.length - 1];
    if (last?.color === color) last.text += glyph;
    else runs.push({ text: glyph, color });
  }
  return runs;
}
