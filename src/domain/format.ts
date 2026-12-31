/** A square plate with two columns per line height. */
export const QUILT_SIZE = { canvasWidth: 120, canvasHeight: 60 } as const;

export function inks(inverted = false) {
  return inverted ? { foreground: '#000000', background: '#ffffff' } : { foreground: '#ffffff', background: '#000000' };
}
