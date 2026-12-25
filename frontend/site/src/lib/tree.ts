import type { PublicPage } from '@portfolio/contract';

export type PageNode = {
  page: PublicPage;
  path: string[];
  ancestors: PageNode[];
  children: PageNode[];
};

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

export const flattenTree = (nodes: PageNode[]): PageNode[] =>
  nodes.flatMap((node) => [node, ...flattenTree(node.children)]);
