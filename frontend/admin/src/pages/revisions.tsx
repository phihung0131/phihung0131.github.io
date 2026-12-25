import type { PageRecord, PageRevision } from '@portfolio/contract';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { displayText, formatDateTime } from '@/lib/format';
import { keys } from '@/lib/queries';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { useConfirm } from '@/ui/confirm';
import { Dialog } from '@/ui/dialog';
import { Loaded } from '@/ui/state';
import type { PageEditorState } from './page-editor';
import { PageArticle } from './preview';

export function PageRevisions({ editor, page }: { editor: PageEditorState; page: PageRecord }) {
  const [open, setOpen] = useState<PageRevision | null>(null);
  const confirm = useConfirm();
  // Every save may add a revision, so the version is part of the key.
  const query = useQuery({
    queryKey: [...keys.revisions(page.id), page.version],
    queryFn: () => api.pages.revisions(page.id),
  });

  const restore = async (revision: PageRevision) => {
    const yes = await confirm({
      title: t.pages.revisionRestoreTitle,
      body: editor.dirty ? t.pages.revisionRestoreDirty : t.pages.revisionRestoreBody,
      action: t.pages.revisionRestore,
      danger: editor.dirty,
    });
    if (!yes) return;
    await editor.run(async () => {
      const record = await api.pages.restoreRevision(page.id, revision.id, editor.version);
      editor.accept(record, { reset: true });
      setOpen(null);
      toast.success(t.pages.revisionRestored);
    });
  };

  return (
    <Loaded query={query}>
      {(revisions) =>
        revisions.length === 0 ? (
          <p className="text-muted">{t.pages.revisionsEmpty}</p>
        ) : (
          <>
            <p className="mb-3 text-muted">{t.pages.revisionsHint}</p>
            <ul className="max-w-5xl divide-y border-y">
              {revisions.map((revision) => (
                <li key={revision.id}>
                  <button
                    type="button"
                    onClick={() => setOpen(revision)}
                    className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-4 px-2 py-2 text-left hover:bg-ink/6"
                  >
                    <span className="font-medium">{formatDateTime(revision.createdAt)}</span>
                    <span className="truncate text-muted">{displayText(revision.title)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {open && (
              <RevisionDialog
                pageId={page.id}
                revision={open}
                busy={editor.busy}
                onClose={() => setOpen(null)}
                onRestore={() => restore(open)}
              />
            )}
          </>
        )
      }
    </Loaded>
  );
}

function RevisionDialog({
  pageId,
  revision,
  busy,
  onClose,
  onRestore,
}: {
  pageId: string;
  revision: PageRevision;
  busy: boolean;
  onClose: () => void;
  onRestore: () => void;
}) {
  const query = useQuery({
    queryKey: [...keys.revisions(pageId), 'data', revision.id],
    queryFn: () => api.pages.revision(pageId, revision.id),
    staleTime: Infinity,
  });
  return (
    <Dialog
      open
      size="lg"
      onClose={onClose}
      title={t.pages.revisionTitle(formatDateTime(revision.createdAt))}
      footer={
        <Button variant="primary" disabled={busy || !query.data} onClick={onRestore}>
          {t.pages.revisionRestore}
        </Button>
      }
    >
      <Loaded query={query}>{(data) => <PageArticle data={data} />}</Loaded>
    </Dialog>
  );
}
