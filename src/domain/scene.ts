import type { QuiltDocument, QuiltNode, SceneNode } from './types';

export function walkNodes(node: SceneNode, visitor: (node: SceneNode) => void): void {
  visitor(node);
  for (const child of node.children) walkNodes(child, visitor);
  if (node.type === 'quilt' && node.nestedDocument) walkNodes(node.nestedDocument.root, visitor);
}

export function countSceneNodes(node: SceneNode): number {
  let count = 0;
  walkNodes(node, () => { count += 1; });
  return count;
}

export function findNode(root: QuiltNode, id: string): SceneNode | undefined {
  let found: SceneNode | undefined;
  walkNodes(root, (node) => { if (node.id === id) found = node; });
  return found;
}

export function findNestedDocument(root: QuiltNode, id: string): QuiltDocument | undefined {
  let found: QuiltDocument | undefined;
  walkNodes(root, (node) => {
    if (node.id === id && node.type === 'quilt' && node.nestedDocument) found = node.nestedDocument;
  });
  return found;
}

export function mapSceneNodes(node: SceneNode, map: (node: SceneNode) => SceneNode): SceneNode {
  const mappedChildren = node.children.map((child) => mapSceneNodes(child, map));
  const withChildren = { ...node, children: mappedChildren } as SceneNode;
  if (withChildren.type === 'quilt' && withChildren.nestedDocument) {
    withChildren.nestedDocument = { ...withChildren.nestedDocument, root: mapSceneNodes(withChildren.nestedDocument.root, map) as QuiltNode };
  }
  return map(withChildren);
}

export function findPathToNode(root: QuiltNode, targetId: string, path: string[] = []): string[] | undefined {
  if (root.id === targetId) return path;
  for (const child of root.children) {
    if (child.id === targetId) return [...path, root.id];
    const nested = child.type === 'quilt' && child.nestedDocument ? findPathToNode(child.nestedDocument.root, targetId, [...path, child.id]) : undefined;
    if (nested) return nested;
    const inner = findPathToNode(child as QuiltNode, targetId, [...path, root.id]);
    if (inner) return inner;
  }
  return undefined;
}
