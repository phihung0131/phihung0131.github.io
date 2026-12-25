import type { EntryKind, EntryRecord } from '@portfolio/contract';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { toastError } from '@/lib/errors';
import { keys } from '@/lib/queries';
import { t } from '@/strings';
import { useConfirm } from '@/ui/confirm';

export function useRemoveEntry(kind: EntryKind) {
  const client = useQueryClient();
  const confirm = useConfirm();
  /** Resolves to true once the record is gone. */
  return async (id: string, name: string, beforeRemoved?: () => void): Promise<boolean> => {
    const yes = await confirm({
      title: t.list.deleteTitle(name),
      body: t.list.deleteBody,
      action: t.common.delete,
      danger: true,
    });
    if (!yes) return false;
    try {
      await api.entries.remove(kind, id);
    } catch (error) {
      toastError(error);
      return false;
    }
    beforeRemoved?.();
    client.setQueryData<EntryRecord[]>(keys.entries(kind), (all) =>
      all?.filter((record) => record.id !== id),
    );
    toast.success(t.list.deleted);
    return true;
  };
}
