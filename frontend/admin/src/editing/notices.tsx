import type { ReactNode } from 'react';
import { formatDateTime } from '@/lib/format';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import type { RecordEditor } from './use-record-editor';

const Notice = ({ children }: { children: ReactNode }) => (
  <div
    role="status"
    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md bg-warn-bg px-4 py-2.5 text-warn"
  >
    {children}
  </div>
);

type Props<D extends object> = {
  editor: RecordEditor<D>;
  labels: Record<string, string>;
};

/** What the author should know before going on: recovered text, outdated or missing language. */
export function Notices<D extends object>({ editor, labels }: Props<D>) {
  const { recovered, record, showMissing, missing } = editor;
  const stale = record?.staleLocale;
  return (
    <div className="flex flex-col gap-2 empty:hidden">
      {recovered && (
        <Notice>
          {t.editing.recovered(formatDateTime(recovered.savedAt))}
          <Button size="sm" onClick={editor.discard}>
            {t.editing.discardRecovered}
          </Button>
        </Notice>
      )}
      {stale && (
        <Notice>
          {t.editing.staleBanner(stale)}
          <Button
            size="sm"
            disabled={editor.busy}
            onClick={() => editor.save({ translationConfirmed: true })}
          >
            {t.editing.staleConfirm(stale)}
          </Button>
        </Notice>
      )}
      {showMissing && missing.length > 0 && (
        <div role="alert" className="rounded-md bg-warn-bg px-4 py-3 text-warn">
          <p className="font-medium">{t.editing.missingTitle}</p>
          <ul className="mt-1 flex flex-wrap gap-x-5">
            {missing.map(({ field, locale }) => (
              <li key={`${field}.${locale}`}>
                <button
                  type="button"
                  className="min-h-8 underline underline-offset-4 touch:min-h-11"
                  onClick={() => editor.focus(field, locale)}
                >
                  {t.editing.missingItem(labels[field] ?? field, locale)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
