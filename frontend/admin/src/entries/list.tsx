import {
  type CollectionKind,
  type EntryRecord,
  findMissingTranslations,
} from '@portfolio/contract';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { toastError } from '@/lib/errors';
import { keys, useEntries } from '@/lib/queries';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { Screen } from '@/ui/layout';
import { MenuItem, MoreMenu } from '@/ui/menu';
import { SortableList } from '@/ui/sortable';
import { Empty, Loaded } from '@/ui/state';
import { Status, WarnTag } from '@/ui/status';
import { entryPath, summarize } from './kinds';
import { useRemoveEntry } from './use-remove-entry';

export function EntryList({ kind }: { kind: CollectionKind }) {
  const query = useEntries(kind);
  const strings = t.entries[kind];
  const add = (
    <Button variant="primary" asChild>
      <Link to={`/entries/${kind}/new`}>
        <Plus />
        {strings.add}
      </Link>
    </Button>
  );
  return (
    <Screen title={strings.menu} actions={query.data?.length ? add : null}>
      <Loaded query={query}>
        {(records) =>
          records.length === 0 ? (
            <Empty title={strings.empty}>{add}</Empty>
          ) : (
            <SortableEntries kind={kind} records={records} />
          )
        }
      </Loaded>
    </Screen>
  );
}

function SortableEntries({ kind, records }: { kind: CollectionKind; records: EntryRecord[] }) {
  const client = useQueryClient();
  const remove = useRemoveEntry(kind);
  const key = keys.entries(kind);
  const reorder = useMutation({
    mutationFn: (next: EntryRecord[]) =>
      api.entries.reorder(
        kind,
        next.map((record) => record.id),
      ),
    onMutate: (next) => {
      client.setQueryData(key, next);
      return records;
    },
    onSuccess: (saved) => {
      client.setQueryData(key, saved);
      toast.success(t.list.reordered, { description: t.list.reorderedHint });
    },
    onError: (error, _next, before) => {
      client.setQueryData(key, before);
      toastError(error);
    },
  });

  return (
    <SortableList
      items={records}
      id={(record) => record.id}
      name={(record) => summarize(kind, record.data as never).title}
      onReorder={(next) => reorder.mutate(next)}
    >
      {(record) => {
        const { title, detail } = summarize(kind, record.data as never);
        const incomplete =
          record.staleLocale !== null || findMissingTranslations(kind, record.data).length > 0;
        return (
          <>
            <Link
              to={entryPath(record)}
              className="group flex min-h-14 min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 py-2"
            >
              <span className="min-w-0 flex-1 basis-56">
                <span className="block truncate font-medium group-hover:text-accent">{title}</span>
                <span className="block truncate text-[0.8125rem] text-muted">{detail}</span>
              </span>
              <span className="flex flex-wrap items-center gap-3 text-[0.8125rem]">
                {incomplete && <WarnTag>{t.list.needsTranslation}</WarnTag>}
                <Status status={record.status} />
              </span>
            </Link>
            <MoreMenu label={t.list.actions(title)}>
              <MenuItem danger onSelect={() => remove(record.id, title)}>
                <Trash2 />
                {t.common.delete}
              </MenuItem>
            </MoreMenu>
          </>
        );
      }}
    </SortableList>
  );
}
