import { memo, Fragment } from 'react';
import type { QuiltDocument } from '../../domain/types';
import type { Look } from '../../domain/look';
import { inks } from '../../domain/format';
import { fontFamily, plate } from '../svg/exportSvg';

export const TextQuiltSurface = memo(function TextQuiltSurface({
  document,
  inverted,
  look,
}: {
  document: QuiltDocument;
  inverted: boolean;
  look: Look;
}) {
  const { row, viewBox, fontSize, transform, stroke } = plate(document, look);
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
        fontSize={fontSize}
        transform={transform}
        stroke={stroke && (stroke.bold ? foreground : background)}
        strokeWidth={stroke?.width}
        strokeLinejoin={stroke && 'round'}
        xmlSpace="preserve"
        style={{ whiteSpace: 'pre', fontVariantLigatures: 'none' }}
      >
        {document.text.lines.map((line, i) => (
          <Fragment key={i}>
            <text {...row(i)} style={{ whiteSpace: 'pre' }}>
              {line}
            </text>
            {i < document.text.height - 1 ? '\n' : ''}
          </Fragment>
        ))}
      </g>
    </svg>
  );
});
