import type { PageSummary } from '@portfolio/contract';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { toastError } from '@/lib/errors';
import { displayText, formatDateTime } from '@/lib/format';
import { keys } from '@/lib/queries';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { useConfirm } from '@/ui/confirm';
import { Screen } from '@/ui/layout';
import { Empty, Loaded } from '@/ui/state';

export function TrashScreen() {
  const query = useQuery({ queryKey: keys.trash, queryFn: api.pages.trash });
  return (
    <Screen title={t.nav.trash}>
      <Loaded query={query}>
        {(pages) =>
          pages.length === 0 ? (
            <Empty title={t.pages.trashEmpty} body={t.pages.trashEmptyBody} />
          ) : (
            <ul className="divide-y border-y">
              {pages.map((page) => (
                <TrashedPage key={page.id} page={page} />
              ))}
            </ul>
          )
        }
      </Loaded>
    </Screen>
  );
}

function TrashedPage({ page }: { page: PageSummary }) {
  const client = useQueryClient();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const title = displayText(page.title);
  const refresh = () => {
    void client.invalidateQueries({ queryKey: keys.trash });
    void client.invalidateQueries({ queryKey: keys.pages });
  };
  const restore = useMutation({
    mutationFn: () => api.pages.restore(page.id),
    onError: toastError,
    onSuccess: () => {
      refresh();
      toast.success(t.pages.restored);
      navigate(`/pages/${page.id}`);
    },
  });
  const remove = useMutation({
    mutationFn: () => api.pages.removePermanently(page.id),
    onError: toastError,
    onSuccess: () => {
      refresh();
      toast.success(t.pages.deletedForever);
    },
  });
  const askRemove = async () => {
    const yes = await confirm({
      title: t.pages.deleteForeverTitle(title),
      body: t.pages.deleteForeverBody,
      action: t.pages.deleteForever,
      danger: true,
    });
    if (yes) remove.mutate();
  };
  const busy = restore.isPending || remove.isPending;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-surface px-3 py-2.5">
      <div className="min-w-0 flex-1 basis-56">
        <p className="truncate font-medium">{title}</p>
        <p className="text-[0.8125rem] text-muted">
          {t.editing.updatedAt} {formatDateTime(page.updatedAt)}
        </p>
      </div>
      <Button size="sm" disabled={busy} onClick={() => restore.mutate()}>
        <RotateCcw />
        {t.pages.restore}
      </Button>
      <Button size="sm" variant="ghost" className="text-danger" disabled={busy} onClick={askRemove}>
        <Trash2 />
        {t.pages.deleteForever}
      </Button>
    </li>
  );
}
