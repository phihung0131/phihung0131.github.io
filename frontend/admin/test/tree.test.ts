import { describe, expect, it } from 'vitest';
import { ancestorsOf, childrenOf, descendantsOf, flatten, resolveDrop } from '../src/pages/tree';

const page = (id: string, parentId: string | null, position: number) => ({
  id,
  parentId,
  position,
});
/* a > (a1 > a11, a2, a3), b */
const pages = [
  page('b', null, 1),
  page('a', null, 0),
  page('a3', 'a', 2),
  page('a1', 'a', 0),
  page('a2', 'a', 1),
  page('a11', 'a1', 0),
];

describe('page tree', () => {
  it('reads pages in order at every level', () => {
    expect(flatten(pages).map((item) => [item.page.id, item.depth])).toEqual([
      ['a', 0],
      ['a1', 1],
      ['a11', 2],
      ['a2', 1],
      ['a3', 1],
      ['b', 0],
    ]);
    expect(ancestorsOf(pages, 'a11').map((item) => item.id)).toEqual(['a', 'a1']);
    expect(descendantsOf(pages, 'a').map((item) => item.id)).toEqual(['a1', 'a11', 'a2', 'a3']);
    expect(childrenOf(pages, 'b')).toEqual([]);
  });

  it('counts the new place without the moved page', () => {
    expect(resolveDrop(pages, 'a1', 'a3', 'after')).toEqual({ parentId: 'a', index: 2 });
    expect(resolveDrop(pages, 'a3', 'a1', 'before')).toEqual({ parentId: 'a', index: 0 });
    expect(resolveDrop(pages, 'a1', 'a3', 'before')).toEqual({ parentId: 'a', index: 1 });
  });

  it('moves to another parent or to the top', () => {
    expect(resolveDrop(pages, 'b', 'a1', 'inside')).toEqual({ parentId: 'a1', index: 1 });
    expect(resolveDrop(pages, 'a11', 'b', 'before')).toEqual({ parentId: null, index: 1 });
  });

  it('refuses a page inside itself or inside its own descendants', () => {
    expect(resolveDrop(pages, 'a', 'a', 'inside')).toBeNull();
    expect(resolveDrop(pages, 'a', 'a11', 'inside')).toBeNull();
    expect(resolveDrop(pages, 'a', 'a2', 'before')).toBeNull();
  });

  it('ignores a drop that changes nothing', () => {
    expect(resolveDrop(pages, 'a1', 'a2', 'before')).toBeNull();
    expect(resolveDrop(pages, 'a2', 'a1', 'after')).toBeNull();
    expect(resolveDrop(pages, 'a11', 'a1', 'inside')).toBeNull();
  });
});
