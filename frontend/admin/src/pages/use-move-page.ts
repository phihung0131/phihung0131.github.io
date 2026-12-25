import type { PageRecord, PageSummary } from '@portfolio/contract';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { toastError } from '@/lib/errors';
import { keys } from '@/lib/queries';
import { t } from '@/strings';
import type { Target } from './tree';

export function useMovePage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ page, target }: { page: PageSummary; target: Target }) =>
      api.pages.move(page.id, { ...target, version: page.version }),
    onSuccess: (pages, { page }) => {
      client.setQueryData(keys.pages, pages);
      // An open editor needs the new version number, or its next save would be refused.
      const moved = pages.find((item) => item.id === page.id);
      client.setQueryData<PageRecord>(
        keys.page(page.id),
        (open) => open && moved && { ...open, ...moved },
      );
      toast.success(t.pages.moved);
    },
    onError: (error) => {
      toastError(error);
      void client.invalidateQueries({ queryKey: keys.pages });
    },
  });
}
