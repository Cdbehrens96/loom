import { memo, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { QuiltDocument } from '../../domain/types';
import { lineToColorRuns } from '../palette';

/** Canonical rows only. There is no cell selection or nested-section navigation. */
export const TextQuiltSurface = memo(function TextQuiltSurface({ document }: { document: QuiltDocument }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [fontSize, setFontSize] = useState(12);
  useLayoutEffect(() => {
    const element = wrap.current;
    if (!element) return;
    const measure = () => {
      const padding = element.clientWidth < 500 ? 32 : 64;
      const width = Math.max(1, element.clientWidth - padding);
      const height = Math.max(1, element.clientHeight - padding);
      const size = Math.max(4, Math.min(19, width / (document.text.width * 0.61), height / (document.text.height * 1.2)));
      setFontSize(size);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [document.text.width, document.text.height]);
  const rows = useMemo(() => document.palette.mode === 'density' && document.palette.colors.length > 1
    ? document.text.lines.map((line, index) => <span key={index}>{lineToColorRuns(line, document.palette).map((run, runIndex) => <span key={runIndex} style={{ color: run.color }}>{run.text}</span>)}{index < document.text.lines.length - 1 ? '\n' : null}</span>)
    : document.text.lines.join('\n'), [document]);
  const style = { '--text-font-size': `${fontSize}px`, background: document.palette.background, color: document.palette.foreground } as CSSProperties;
  return <div ref={wrap} className="text-surface-wrap" style={style} data-text-width={document.text.width} data-text-height={document.text.height}><pre className="text-surface" data-quilt-text="true" aria-label={`${document.metadata.title}, ${document.metadata.subject}`} tabIndex={0}>{rows}</pre></div>;
});
