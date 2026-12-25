import type { PageSummary } from '@portfolio/contract';
import { useState } from 'react';
import { displayText } from '@/lib/format';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { Dialog } from '@/ui/dialog';
import { Select } from '@/ui/input';
import { Labeled } from '@/ui/labeled';
import { childrenOf, descendantsOf, flatten } from './tree';
import { useMovePage } from './use-move-page';

/** Moving without drag and drop: choose a parent, then a place among its children. */
export function MoveDialog({
  page,
  pages,
  onClose,
}: {
  page: PageSummary;
  pages: PageSummary[];
  onClose: () => void;
}) {
  const [parentId, setParentId] = useState(page.parentId);
  const current = childrenOf(pages, page.parentId).findIndex((item) => item.id === page.id);
  const [index, setIndex] = useState(current);
  const move = useMovePage();

  const excluded = new Set([page.id, ...descendantsOf(pages, page.id).map((item) => item.id)]);
  const parents = flatten(pages).filter((item) => !excluded.has(item.page.id));
  const siblings = childrenOf(pages, parentId).filter((item) => item.id !== page.id);
  const unchanged = parentId === page.parentId && index === current;

  return (
    <Dialog
      open
      onClose={onClose}
      title={t.pages.moveTitle(displayText(page.title))}
      footer={
        <>
          <Button onClick={onClose}>{t.common.cancel}</Button>
          <Button
            variant="primary"
            disabled={unchanged || move.isPending}
            onClick={() =>
              move.mutate({ page, target: { parentId, index } }, { onSuccess: onClose })
            }
          >
            {t.pages.moveAction}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Labeled label={t.pages.moveParent}>
          {(id) => (
            <Select
              id={id}
              value={parentId ?? ''}
              onChange={(event) => {
                const next = event.target.value || null;
                setParentId(next);
                setIndex(childrenOf(pages, next).filter((item) => item.id !== page.id).length);
              }}
            >
              <option value="">{t.pages.moveRoot}</option>
              {parents.map(({ page: parent, depth }) => (
                <option key={parent.id} value={parent.id}>
                  {'\u2003'.repeat(depth)}
                  {displayText(parent.title)}
                </option>
              ))}
            </Select>
          )}
        </Labeled>
        <Labeled label={t.pages.movePosition}>
          {(id) => (
            <Select
              id={id}
              value={index}
              onChange={(event) => setIndex(Number(event.target.value))}
            >
              <option value={0}>{t.pages.moveFirst}</option>
              {siblings.map((sibling, position) => (
                <option key={sibling.id} value={position + 1}>
                  {t.pages.moveAfter(displayText(sibling.title))}
                </option>
              ))}
            </Select>
          )}
        </Labeled>
      </div>
    </Dialog>
  );
}
