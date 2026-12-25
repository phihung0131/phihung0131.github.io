import type { PageSummary } from '@portfolio/contract';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { toastError } from '@/lib/errors';
import { displayText } from '@/lib/format';
import { keys } from '@/lib/queries';
import { t } from '@/strings';
import { useConfirm } from '@/ui/confirm';
import { descendantsOf } from './tree';

export function useTrashPage(pages: PageSummary[]) {
  const client = useQueryClient();
  const confirm = useConfirm();
  /** Resolves to the ids that moved to the trash. */
  return async (page: PageSummary): Promise<string[]> => {
    const below = descendantsOf(pages, page.id);
    const yes = await confirm({
      title: t.pages.trashTitle(displayText(page.title)),
      body: t.pages.trashBody(below.length),
      action: t.pages.trash,
      danger: true,
    });
    if (!yes) return [];
    try {
      await api.pages.remove(page.id);
    } catch (error) {
      toastError(error);
      return [];
    }
    toast.success(t.pages.trashed);
    await client.invalidateQueries({ queryKey: keys.pages });
    void client.invalidateQueries({ queryKey: keys.trash });
    return [page, ...below].map((item) => item.id);
  };
}
