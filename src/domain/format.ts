/** A square plate with two columns per line height. */
export const QUILT_SIZE = { canvasWidth: 120, canvasHeight: 60 } as const;

/** Characters per row on the square plate. Rows are always half as many. */
export const RESOLUTION = { min: 8, max: 240, step: 4, default: QUILT_SIZE.canvasWidth } as const;

/** Motifs need this many columns. Anything coarser is a reduction of this size. */
export const DRAWING_MIN = 40;

export function quiltSize(resolution: number = RESOLUTION.default) {
  const { min, max, step } = RESOLUTION;
  const value = Number.isFinite(resolution) ? resolution : RESOLUTION.default;
  const canvasWidth = min + Math.round((Math.max(min, Math.min(max, value)) - min) / step) * step;
  return { canvasWidth, canvasHeight: canvasWidth / 2 };
}

/** Undefined for older documents, which keep their character size and are centered instead. */
export function customResolution({
  generationManifest,
  text,
}: {
  generationManifest?: { resolution?: number };
  text: { width: number; height: number };
}) {
  const resolution = generationManifest?.resolution;
  return resolution === text.width && text.height * 2 === text.width ? resolution : undefined;
}

export function inks(inverted = false) {
  return inverted ? { foreground: '#000000', background: '#ffffff' } : { foreground: '#ffffff', background: '#000000' };
}
