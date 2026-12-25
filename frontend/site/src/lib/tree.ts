import type { PublicPage } from '@portfolio/contract';

export type PageNode = {
  page: PublicPage;
  /** Slugs from the space down to this page. */
  path: string[];
  ancestors: PageNode[];
  children: PageNode[];
};

/**
 * Pages whose parent is not in the snapshot are left out: the parent is private,
 * and publishing the child under a guessed address would reveal it.
 */
export function buildTree(pages: PublicPage[]): PageNode[] {
  const byParent = Map.groupBy(pages, (page) => page.parentId);
  const build = (parent: PageNode | null): PageNode[] =>
    (byParent.get(parent?.page.id ?? null) ?? [])
      .toSorted((a, b) => a.position - b.position || a.slug.localeCompare(b.slug))
      .map((page) => {
        const node: PageNode = {
          page,
          path: [...(parent?.path ?? []), page.slug],
          ancestors: parent ? [...parent.ancestors, parent] : [],
          children: [],
        };
        node.children = build(node);
        return node;
      });
  return build(null);
}

/** Reading order: each page before its children. */
export const flattenTree = (nodes: PageNode[]): PageNode[] =>
  nodes.flatMap((node) => [node, ...flattenTree(node.children)]);
