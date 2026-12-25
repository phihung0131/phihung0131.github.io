import {
  type EntryData,
  type EntryKind,
  type EntryRecord,
  entrySchemas,
} from '@portfolio/contract';
import { Trash2 } from 'lucide-react';
import type { ComponentType } from 'react';
import { useNavigate } from 'react-router';
import { EditorShell } from '@/editing/editor-shell';
import { useRecordEditor } from '@/editing/use-record-editor';
import { api } from '@/lib/api';
import { useEntries, useStoreEntry } from '@/lib/queries';
import { t } from '@/strings';
import { moveNotes } from '@/translate/memory';
import { Screen } from '@/ui/layout';
import { MenuItem } from '@/ui/menu';
import { Empty, Loaded } from '@/ui/state';
import { entryForms, type FormProps } from './forms';
import { emptyEntry, entryPath, summarize } from './kinds';
import { useRemoveEntry } from './use-remove-entry';

/** `id` is left out for profile and settings, of which there is only one. */
export function EntryEditor<K extends EntryKind>({ kind, id }: { kind: K; id?: string }) {
  const query = useEntries(kind);
  const isNew = id === 'new';
  if (query.data === undefined)
    return (
      <Screen>
        <Loaded query={query}>{() => null}</Loaded>
      </Screen>
    );
  const record = isNew
    ? null
    : id
      ? query.data.find((item) => item.id === id)
      : (query.data[0] ?? null);
  if (record === undefined)
    return (
      <Screen>
        <Empty title={t.errors.not_found} />
      </Screen>
    );
  return <LoadedEditor key={`${kind}/${id}`} kind={kind} record={record} single={!id} />;
}

function LoadedEditor<K extends EntryKind>({
  kind,
  record,
  single,
}: {
  kind: K;
  record: EntryRecord<K> | null;
  single: boolean;
}) {
  const navigate = useNavigate();
  const store = useStoreEntry(kind);
  const remove = useRemoveEntry(kind);
  const strings = t.entries[kind];
  const editor = useRecordEditor<EntryData<K>, EntryRecord<K>>({
    kind,
    recoveryKey: `${kind}/${record?.id ?? 'new'}`,
    schema: entrySchemas[kind],
    empty: emptyEntry[kind] as EntryData<K>,
    record,
    create: (data) => api.entries.create(kind, data),
    save: (id, body) => api.entries.save(kind, id, body),
    publish: (id, version) => api.entries.publish(kind, id, version),
    unpublish: (id, version) => api.entries.unpublish(kind, id, version),
    reload: async () => {
      const all = await api.entries.list(kind);
      return all.find((item) => single || item.id === record?.id) ?? null;
    },
    onRecord: store,
    onCreated: (created) => {
      moveNotes(`${kind}/new`, `${kind}/${created.id}`);
      if (!single) navigate(entryPath(created), { replace: true });
    },
  });

  const { title } = summarize(kind, editor.data);
  const current = editor.record;
  const list = `/entries/${kind}`;
  // The map ties each kind to its own form; TypeScript cannot follow that through a generic.
  const Form = entryForms[kind] as ComponentType<FormProps<K>>;
  const askRemove = async () => {
    if (current && (await remove(current.id, title, editor.discard))) navigate(list);
  };

  return (
    <EditorShell
      editor={editor}
      title={!current && !single ? strings.add : title}
      labels={strings.fields}
      back={single ? undefined : { to: list, label: strings.menu }}
      menu={
        !single && (
          <MenuItem danger onSelect={askRemove}>
            <Trash2 />
            {t.common.delete}
          </MenuItem>
        )
      }
    >
      <Form editor={editor} />
    </EditorShell>
  );
}
