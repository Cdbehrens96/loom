import { memo, Fragment } from 'react';
import type { QuiltDocument } from '../../domain/types';
import { inks } from '../../domain/format';
import { fontFamily, plate, SVG_CELL_METRICS } from '../svg/exportSvg';

export const TextQuiltSurface = memo(function TextQuiltSurface({
  document,
  inverted,
}: {
  document: QuiltDocument;
  inverted: boolean;
}) {
  const { positions, baseline, viewBox } = plate(document);
  const { foreground, background } = inks(inverted);
  return (
    <svg
      viewBox={viewBox}
      style={{ background }}
      className="text-surface"
      role="img"
      aria-label={document.metadata.title}
      tabIndex={0}
      data-text-width={document.text.width}
      data-text-height={document.text.height}
    >
      <g
        data-quilt-text="true"
        fill={foreground}
        fontFamily={fontFamily}
        fontSize={SVG_CELL_METRICS.fontSize}
        xmlSpace="preserve"
        style={{ whiteSpace: 'pre', fontVariantLigatures: 'none' }}
      >
        {document.text.lines.map((line, i) => (
          <Fragment key={i}>
            <text x={positions} y={baseline(i)} style={{ whiteSpace: 'pre' }}>
              {line}
            </text>
            {i < document.text.height - 1 ? '\n' : ''}
          </Fragment>
        ))}
      </g>
    </svg>
  );
});
