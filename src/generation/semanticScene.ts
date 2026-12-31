import type { Bounds, NodeStyle, QuiltNode, RegionNode, SceneNode } from '../domain/types';
import type { TextQuiltDocument } from '../domain/types';
import type { TextTopologyDefinition } from './topologies/text';
import { stableId } from '../utils/seededRandom';

const mono = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
function normalized(x: number, y: number, width: number, height: number, topology: TextTopologyDefinition): Bounds {
  return {
    x: x / topology.width,
    y: y / topology.height,
    width: width / topology.width,
    height: height / topology.height,
  };
}
function base(
  id: string,
  seed: string,
  bounds: Bounds,
  role: string,
  style: NodeStyle,
  children: SceneNode[] = [],
): {
  id: string;
  seed: string;
  bounds: Bounds;
  zIndex: number;
  semanticRole: string;
  style: NodeStyle;
  children: SceneNode[];
} {
  return { id, seed, bounds, zIndex: 1, semanticRole: role, style: { fontFamily: mono, ...style }, children };
}

/** Semantic provenance only. The text compiler, not this tree, owns visible layout. */
export function buildSemanticRoot(seed: string, topology: TextTopologyDefinition, text: TextQuiltDocument): QuiltNode {
  const children: SceneNode[] = [];
  const root: QuiltNode = {
    ...base(
      stableId(seed, 'semantic-root', 0),
      seed,
      { x: 0, y: 0, width: 1, height: 1 },
      'complete text composition',
      { fill: '#000000' },
      children,
    ),
    type: 'quilt',
    taxonomy: text.nestedQuilts.length ? 'recursive-quilt' : 'classic-quilt',
    compositionId: text.id,
  };
  topology.regions.forEach((plan) => {
    const regionChildren: SceneNode[] = [];
    const region: RegionNode = {
      ...base(
        plan.id,
        plan.seed,
        normalized(plan.x, plan.y, plan.width, plan.height, topology),
        plan.semanticFocus,
        { fill: '#000000', stroke: '#ffffff', opacity: 1 },
        regionChildren,
      ),
      type: 'region',
      regionKind:
        plan.role === 'void'
          ? 'void'
          : plan.role === 'monument'
            ? 'monument'
            : plan.role === 'marginal'
              ? 'marginalia'
              : 'field',
      label: plan.title,
      borderMode: plan.borderMode,
      areaWeight: plan.areaWeight,
    };
    const nested = text.nestedQuilts.find(
      (entry) =>
        entry.bounds.x >= plan.x &&
        entry.bounds.y >= plan.y &&
        entry.bounds.x < plan.x + plan.width &&
        entry.bounds.y < plan.y + plan.height,
    );
    if (nested)
      regionChildren.push({
        ...base(
          nested.id,
          nested.document.seed,
          normalized(nested.bounds.x, nested.bounds.y, nested.bounds.width, nested.bounds.height, topology),
          'semantic zoom',
          { fill: '#000000' },
        ),
        type: 'quilt',
        taxonomy: 'recursive-quilt',
        compositionId: nested.document.id,
        children: [],
      });
    children.push(region);
  });
  return root;
}
