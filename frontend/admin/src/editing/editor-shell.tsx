import { REQUIRED_FIELDS } from '@portfolio/contract';
import { ArrowLeft } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { FieldProvider } from '@/fields/context';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { t } from '@/strings';
import { otherLocale } from '@/translate/plan';
import { useTranslation } from '@/translate/use-translation';
import { Button } from '@/ui/button';
import { useConfirm } from '@/ui/confirm';
import { Dialog } from '@/ui/dialog';
import { COLUMN, ScreenTitle } from '@/ui/layout';
import { MenuItem, MoreMenu } from '@/ui/menu';
import { Status } from '@/ui/status';
import { ConflictDialog } from './conflict-dialog';
import { LeaveGuard } from './leave-guard';
import { LocaleSwitch } from './locale-switch';
import { Notices } from './notices';
import { toPlainText } from './plain-text';
import type { RecordEditor } from './use-record-editor';

type Props<D extends object> = {
  editor: RecordEditor<D>;
  title: string;
  labels: Record<string, string>;
  back?: { to: string; label: string };
  /** Extra entries for the menu with less common actions. */
  menu?: ReactNode;
  /** Extra controls next to the save buttons. */
  tools?: ReactNode;
  wide?: boolean;
  children: ReactNode;
};

/** The frame around every editor: title, saving, publishing, and all questions they raise. */
export function EditorShell<D extends object>({
  editor,
  title,
  labels,
  back,
  menu,
  tools,
  wide,
  children,
}: Props<D>) {
  const { record, dirty, busy } = editor;
  const confirm = useConfirm();
  const translation = useTranslation(editor, labels);
  const save = useRef(editor.save);
  useEffect(() => {
    save.current = editor.save;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
      event.preventDefault();
      void save.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const unpublish = async () => {
    const yes = await confirm({
      title: t.editing.unpublishTitle,
      body: t.editing.unpublishBody,
      action: t.editing.unpublish,
    });
    if (yes) await editor.unpublish();
  };

  const canPublish = dirty || !record || record.status !== 'published';
  const staleLocale = record?.staleLocale ?? null;
  const column = cn(COLUMN, wide && 'max-w-none');

  return (
    <FieldProvider
      value={{
        labels,
        required: REQUIRED_FIELDS[editor.kind] ?? [],
        errors: editor.errors,
        missing: new Set(editor.missing.map(({ field, locale }) => `${field}.${locale}`)),
        staleLocale,
        locale: editor.locale,
      }}
    >
      <div className="@container pb-24 sm:pb-10">
        <header className="z-20 border-b bg-surface py-2 sm:sticky sm:top-14 lg:top-0">
          <div className={cn(column, 'flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1')}>
            <div className="min-w-0 flex-1">
              {back && (
                <Link
                  to={back.to}
                  className="inline-flex items-center gap-1 text-[0.8125rem] text-muted hover:text-ink touch:min-h-8"
                >
                  <ArrowLeft aria-hidden className="size-3.5" />
                  {back.label}
                </Link>
              )}
              <div className="flex flex-wrap items-baseline gap-x-4">
                <ScreenTitle>{title}</ScreenTitle>
                <span className="text-[0.8125rem]">
                  {dirty ? (
                    <span className="font-medium text-warn">{t.editing.unsaved}</span>
                  ) : (
                    record && <Status status={record.status} />
                  )}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-20 max-sm:border-t max-sm:bg-surface max-sm:px-4 max-sm:py-2">
              {tools}
              {translation.needed && (
                <Button
                  variant="ghost"
                  className="max-sm:hidden"
                  disabled={busy}
                  onClick={() => translation.start('preview')}
                >
                  {t.translate.preview}
                </Button>
              )}
              <Button
                className="max-sm:flex-1"
                disabled={busy || (!dirty && record !== null)}
                title={t.editing.saveHint}
                aria-keyshortcuts="Control+S"
                onClick={() => editor.save()}
              >
                {busy ? t.common.saving : t.editing.save}
              </Button>
              <Button
                variant="primary"
                className="max-sm:flex-1"
                disabled={busy || !canPublish}
                onClick={() =>
                  translation.needed ? translation.start('publish') : editor.publish()
                }
              >
                {translation.needed ? t.translate.publish : t.editing.publish}
              </Button>
              <MoreMenu label={t.common.more}>
                {translation.needed && (
                  <MenuItem
                    className="sm:hidden"
                    disabled={busy}
                    onSelect={() => translation.start('preview')}
                  >
                    {t.translate.preview}
                  </MenuItem>
                )}
                <MenuItem
                  disabled={busy}
                  onSelect={() => editor.setWriting(otherLocale(editor.writing))}
                >
                  {t.translate.writeIn(otherLocale(editor.writing))}
                </MenuItem>
                {record && record.status !== 'draft' && (
                  <MenuItem disabled={busy} onSelect={unpublish}>
                    {t.editing.unpublish}
                  </MenuItem>
                )}
                {record && menu}
              </MoreMenu>
            </div>
          </div>
          <div className={column}>
            <LocaleSwitch editor={editor} className="mt-2 @3xl:hidden" />
          </div>
        </header>

        <div className={cn(column, 'flex flex-col gap-4 pt-6')}>
          <Notices editor={editor} labels={labels} />
          <div>{children}</div>
          {record && <RecordDates record={record} />}
        </div>
      </div>

      <LeaveGuard
        isDirty={editor.isDirtyNow}
        onSave={() => editor.save()}
        onDiscard={editor.discard}
      />
      {translation.dialogs}
      <ConflictDialog
        open={editor.conflict}
        text={() => toPlainText(editor.data, labels)}
        onReload={editor.reload}
        onClose={editor.closeConflict}
      />
      {staleLocale && (
        <Dialog
          open={editor.askStale}
          onClose={editor.closeStale}
          title={t.editing.staleTitle(staleLocale)}
          description={t.editing.staleBody(staleLocale)}
          footer={
            <>
              <Button
                onClick={() => {
                  editor.closeStale();
                  editor.setLocale(staleLocale);
                }}
              >
                {t.editing.staleEdit(staleLocale)}
              </Button>
              <Button variant="primary" onClick={() => editor.publish({ confirmed: true })}>
                {t.editing.stalePublish}
              </Button>
            </>
          }
        />
      )}
    </FieldProvider>
  );
}

function RecordDates({
  record,
}: {
  record: { createdAt: string; updatedAt: string; publishedAt: string | null };
}) {
  const dates = [
    [t.editing.createdAt, formatDateTime(record.createdAt)],
    [t.editing.updatedAt, formatDateTime(record.updatedAt)],
    [
      t.editing.publishedAt,
      record.publishedAt ? formatDateTime(record.publishedAt) : t.editing.neverPublished,
    ],
  ];
  return (
    <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-1 border-t pt-4 text-[0.8125rem] text-muted">
      {dates.map(([label, value]) => (
        <div key={label} className="flex gap-1.5">
          <dt>{label}</dt>
          <dd className="text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
