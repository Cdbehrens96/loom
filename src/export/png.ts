import type { QuiltDocument } from '../domain/types';
import type { Look } from '../domain/look';
import { documentToSvg } from '../rendering/svg/exportSvg';

/** Rasterize the same plate as SVG export, independent of viewport size and device scale. */
export async function documentToPng(quilt: QuiltDocument, inverted = false, look?: Look): Promise<Blob> {
  const svg = new Blob([documentToSvg(quilt, inverted, look)], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svg);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable.');
    context.drawImage(image, 0, 0);
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((png) => {
        if (png) resolve(png);
        else reject(new Error('Could not encode PNG.'));
      }, 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
