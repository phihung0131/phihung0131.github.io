import type { PageSummary } from '@portfolio/contract';

type Node = Pick<PageSummary, 'id' | 'parentId' | 'position'>;
export type Drop = 'before' | 'inside' | 'after';
export type Target = { parentId: string | null; index: number };

export function childrenOf<T extends Node>(pages: readonly T[], parentId: string | null): T[] {
  return pages.filter((page) => page.parentId === parentId).sort((a, b) => a.position - b.position);
}

export function ancestorsOf<T extends Node>(pages: readonly T[], id: string): T[] {
  const byId = new Map(pages.map((page) => [page.id, page]));
  const path: T[] = [];
  let parent = byId.get(byId.get(id)?.parentId ?? '');
  while (parent && !path.includes(parent)) {
    path.unshift(parent);
    parent = byId.get(parent.parentId ?? '');
  }
  return path;
}

export function descendantsOf<T extends Node>(pages: readonly T[], id: string): T[] {
  return childrenOf(pages, id).flatMap((child) => [child, ...descendantsOf(pages, child.id)]);
}

export function flatten<T extends Node>(
  pages: readonly T[],
  parentId: string | null = null,
  depth = 0,
): { page: T; depth: number }[] {
  return childrenOf(pages, parentId).flatMap((page) => [
    { page, depth },
    ...flatten(pages, page.id, depth + 1),
  ]);
}

export function resolveDrop(
  pages: readonly Node[],
  activeId: string,
  overId: string,
  drop: Drop,
): Target | null {
  const active = pages.find((page) => page.id === activeId);
  const over = pages.find((page) => page.id === overId);
  if (!active || !over || activeId === overId) return null;
  if (descendantsOf(pages, activeId).some((page) => page.id === overId)) return null;

  const parentId = drop === 'inside' ? over.id : over.parentId;
  const siblings = childrenOf(pages, parentId).filter((page) => page.id !== activeId);
  const overIndex = siblings.indexOf(over as (typeof siblings)[number]);
  const index = drop === 'inside' ? siblings.length : drop === 'before' ? overIndex : overIndex + 1;

  const currentIndex = childrenOf(pages, active.parentId).findIndex((page) => page.id === activeId);
  return parentId === active.parentId && index === currentIndex ? null : { parentId, index };
}

export const blockingAncestors = (pages: readonly PageSummary[], id: string) =>
  ancestorsOf(pages, id).filter((page) => page.visibility !== 'public' || page.status === 'draft');
