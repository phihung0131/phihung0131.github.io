import type { PageRecord, PageSummary } from '@portfolio/contract';
import { Globe, Lock } from 'lucide-react';
import { Link } from 'react-router';
import { api } from '@/lib/api';
import { reportDeploy } from '@/lib/deploy';
import { displayText } from '@/lib/format';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { useConfirm } from '@/ui/confirm';
import type { PageEditorState } from './page-editor';
import { blockingAncestors, childrenOf } from './tree';

/** Who can read the page now, and what stands in the way if the answer is nobody. */
export function VisibilityPanel({
  editor,
  page,
  pages,
}: {
  editor: PageEditorState;
  page: PageRecord;
  pages: PageSummary[];
}) {
  const confirm = useConfirm();
  const isPublic = page.visibility === 'public';
  const blocking = blockingAncestors(pages, page.id);
  const isPublished = page.status !== 'draft';

  const change = async () => {
    const yes = await confirm(
      isPublic
        ? { title: t.pages.privateTitle, body: t.pages.privateBody, action: t.pages.toPrivate }
        : {
            title: t.pages.publicTitle,
            action: t.pages.toPublic,
            body: (
              <>
                <p>{isPublished ? t.pages.publicPublished : t.pages.publicDraft}</p>
                {childrenOf(pages, page.id).length > 0 && (
                  <p className="mt-2">{t.pages.publicChildren}</p>
                )}
                {blocking.length > 0 && (
                  <p className="mt-2">
                    {t.pages.blocked} {blocking.map((item) => displayText(item.title)).join(', ')}
                  </p>
                )}
              </>
            ),
          },
    );
    if (!yes) return;
    await editor.run(async () => {
      const next = isPublic ? 'private' : 'public';
      const { record, deploy } = await api.pages.setVisibility(page.id, next, editor.version);
      editor.accept(record);
      reportDeploy(isPublic ? t.pages.nowPrivate : t.pages.nowPublic, deploy);
    });
  };

  const Icon = isPublic ? Globe : Lock;
  return (
    <div className="flex flex-col items-start gap-3">
      <div className="flex items-start gap-2.5">
        <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
        <div>
          <p className="font-medium">{t.visibility[page.visibility]}</p>
          {!isPublic && <p className="text-muted">{t.pages.onlyYou}</p>}
          {isPublic && !isPublished && <p className="text-warn">{t.pages.notPublished}</p>}
          {isPublic && isPublished && blocking.length === 0 && (
            <p className="text-muted">{t.pages.reachable}</p>
          )}
          {isPublic && isPublished && blocking.length > 0 && (
            <div className="text-warn">
              <p>{t.pages.blocked}</p>
              <ul>
                {blocking.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={`/pages/${item.id}`}
                      className="underline underline-offset-4 touch:inline-flex touch:min-h-11 touch:items-center"
                    >
                      {displayText(item.title)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
      <Button size="sm" disabled={editor.busy} onClick={change}>
        {isPublic ? t.pages.toPrivate : t.pages.toPublic}
      </Button>
    </div>
  );
}
