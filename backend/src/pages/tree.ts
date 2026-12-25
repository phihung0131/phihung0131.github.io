import type { Visibility } from '@portfolio/contract';

export type TreeNode = {
  id: string;
  parentId: string | null;
  visibility: Visibility;
  published: boolean;
};

/**
 * Walks down from the spaces and stops at the first page that is private or not published,
 * so nothing below such a page can be reached.
 */
export function reachablePages(nodes: readonly TreeNode[]): Set<string> {
  const children = Map.groupBy(nodes, (node) => node.parentId);
  const reachable = new Set<string>();
  const queue = [...(children.get(null) ?? [])];
  for (const node of queue) {
    if (node.visibility !== 'public' || !node.published) continue;
    reachable.add(node.id);
    queue.push(...(children.get(node.id) ?? []));
  }
  return reachable;
}
