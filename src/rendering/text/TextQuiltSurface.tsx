import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import type { QuiltDocument, TextRegionMetadata } from '../../domain/types';
import { textDocumentToPlainText } from '../../compilation/textQuilt';
import { lineToColorRuns } from '../palette';

export type TextQuiltSurfaceProps = {
  document: QuiltDocument;
  selectedNodeId?: string;
  pureText?: boolean;
  metadataOverlay?: boolean;
  onSelect?: (id: string) => void;
  onEnterNested?: (id: string) => void;
};

function cellFromEvent(event: MouseEvent<HTMLPreElement>, document: QuiltDocument): { x: number; y: number } {
  const bounds = event.currentTarget.getBoundingClientRect();
  return { x: Math.max(0, Math.min(document.text.width - 1, Math.floor(((event.clientX - bounds.left) / Math.max(1, bounds.width)) * document.text.width))), y: Math.max(0, Math.min(document.text.height - 1, Math.floor(((event.clientY - bounds.top) / Math.max(1, bounds.height)) * document.text.height))) };
}

function regionAt(document: QuiltDocument, cell: { x: number; y: number }): TextRegionMetadata | undefined {
  return document.text.regionMetadata.find((region) => cell.x >= region.bounds.x && cell.x < region.bounds.x + region.bounds.width && cell.y >= region.bounds.y && cell.y < region.bounds.y + region.bounds.height);
}

export function TextQuiltSurface({ document, pureText = true, metadataOverlay = false, onSelect, onEnterNested }: TextQuiltSurfaceProps) {
  const surfaceWrapRef = useRef<HTMLDivElement>(null);
  const [fontSize, setFontSize] = useState<number>();
  useEffect(() => {
    const element = surfaceWrapRef.current;
    if (!element) return undefined;
    const measure = () => {
      const availableWidth = Math.max(1, element.clientWidth - 98);
      const availableHeight = Math.max(1, element.clientHeight - 100);
      const fitByWidth = availableWidth / Math.max(1, document.text.width * 0.602);
      const fitByHeight = availableHeight / Math.max(1, document.text.height * 1.16);
      setFontSize(Math.max(8, Math.min(17, fitByWidth, fitByHeight)));
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(element);
    return () => observer?.disconnect();
  }, [document.text.width, document.text.height]);
  const handleClick = (event: MouseEvent<HTMLPreElement>) => { const region = regionAt(document, cellFromEvent(event, document)); if (region) onSelect?.(region.id); };
  const handleDoubleClick = (event: MouseEvent<HTMLPreElement>) => { const cell = cellFromEvent(event, document); const nested = document.text.nestedQuilts.find((entry) => cell.x >= entry.bounds.x && cell.x < entry.bounds.x + entry.bounds.width && cell.y >= entry.bounds.y && cell.y < entry.bounds.y + entry.bounds.height); if (nested) onEnterNested?.(nested.id); else { const region = regionAt(document, cell); if (region) onSelect?.(region.id); } };
  const surfaceStyle = fontSize ? { '--text-font-size': `${fontSize}px` } as CSSProperties : undefined;
  const colored = document.palette.mode === 'density' && document.palette.colors.length > 1;
  return <div ref={surfaceWrapRef} className={`text-surface-wrap${pureText ? ' pure-text' : ''}`} data-text-width={document.text.width} data-text-height={document.text.height}><pre className="text-surface" style={surfaceStyle} data-quilt-text="true" aria-label={`${document.metadata.title}, ${document.metadata.subject}`} onClick={handleClick} onDoubleClick={handleDoubleClick}>{colored ? document.text.lines.map((line, index) => <span key={index}>{lineToColorRuns(line, document.palette).map((run, runIndex) => <span key={runIndex} style={{ color: run.color }}>{run.text}</span>)}{index < document.text.lines.length - 1 ? '\n' : null}</span>) : textDocumentToPlainText(document.text)}</pre>{metadataOverlay && !document.artDirection.controls.wordlessMode ? <div className="text-metadata-overlay"><span>{document.text.width} × {document.text.height} cells</span><span>{document.topology.name}</span><span>{document.artDirection.primarySchool}</span><span>Q {document.quality.overall}</span></div> : null}</div>;
}
