import { type Locale, type PageData, type PageRecord, pageDataSchema } from '@portfolio/contract';
import { useQuery } from '@tanstack/react-query';
import { Eye } from 'lucide-react';
import { Tabs } from 'radix-ui';
import { useState } from 'react';
import { useParams } from 'react-router';
import { EditorShell } from '@/editing/editor-shell';
import { type RecordEditorOf, useRecordEditor } from '@/editing/use-record-editor';
import { api } from '@/lib/api';
import { displayText } from '@/lib/format';
import { keys, usePages, useStorePage } from '@/lib/queries';
import { t } from '@/strings';
import { IconButton } from '@/ui/button';
import { Loaded } from '@/ui/state';
import { PageContent } from './content';
import { PagePreview } from './preview';
import { PageProperties } from './properties';
import { PageRevisions } from './revisions';

export type PageEditorState = RecordEditorOf<PageData, PageRecord>;
const TABS = ['content', 'properties', 'history'] as const;
type Tab = (typeof TABS)[number];

export default function PageEditorScreen() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: keys.page(id), queryFn: () => api.pages.get(id) });
  return <Loaded query={query}>{(page) => <PageEditor key={page.id} page={page} />}</Loaded>;
}

function PageEditor({ page }: { page: PageRecord }) {
  const [tab, setTab] = useState<Tab>('content');
  const [preview, setPreview] = useState<Locale | null>(null);
  const pages = usePages().data ?? [];
  const store = useStorePage();
  const editor = useRecordEditor<PageData, PageRecord>({
    kind: 'page',
    recoveryKey: `page/${page.id}`,
    schema: pageDataSchema,
    empty: page.data,
    record: page,
    save: api.pages.save,
    publish: api.pages.publish,
    unpublish: api.pages.unpublish,
    reload: () => api.pages.get(page.id),
    onRecord: store,
    onFocusField: (field) =>
      setTab(field === 'title' || field === 'body' ? 'content' : 'properties'),
  });
  const current = editor.record ?? page;

  return (
    <EditorShell
      wide
      editor={editor}
      title={displayText(editor.data.title)}
      labels={t.pages.fields}
      back={{ to: '/pages', label: t.pages.tree }}
      tools={
        <IconButton label={t.pages.preview} onClick={() => setPreview(editor.locale)}>
          <Eye />
        </IconButton>
      }
    >
      <Tabs.Root value={tab} onValueChange={(next) => setTab(next as Tab)}>
        <Tabs.List className="mb-5 flex gap-5 border-b">
          {TABS.map((name) => (
            <Tabs.Trigger
              key={name}
              value={name}
              className="-mb-px h-10 border-b-2 border-transparent text-muted hover:text-ink data-[state=active]:border-accent data-[state=active]:font-medium data-[state=active]:text-ink touch:h-11"
            >
              {t.pages.tabs[name]}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {/* Stays mounted, so the cursor and the undo history survive a look at another tab. */}
        <Tabs.Content value="content" forceMount className="data-[state=inactive]:hidden">
          <PageContent editor={editor} />
        </Tabs.Content>
        <Tabs.Content value="properties" className="max-w-5xl">
          <PageProperties editor={editor} page={current} pages={pages} />
        </Tabs.Content>
        <Tabs.Content value="history">
          <PageRevisions editor={editor} page={current} />
        </Tabs.Content>
      </Tabs.Root>
      {preview && (
        <PagePreview data={editor.data} initialLocale={preview} onClose={() => setPreview(null)} />
      )}
    </EditorShell>
  );
}
