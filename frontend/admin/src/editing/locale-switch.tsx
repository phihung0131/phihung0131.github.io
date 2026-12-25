import { LOCALES } from '@portfolio/contract';
import { cn } from '@/lib/cn';
import { t } from '@/strings';
import type { RecordEditor } from './use-record-editor';

/** Chooses the language to show where there is no room for both side by side. */
export function LocaleSwitch<D extends object>({
  editor,
  className,
}: {
  editor: RecordEditor<D>;
  className: string;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a set of toggle buttons is not a fieldset
    <div
      role="group"
      aria-label={t.editing.languages}
      className={cn('grid grid-cols-2 rounded-md border border-edge p-0.5', className)}
    >
      {LOCALES.map((locale) => {
        const missing = editor.missing.filter((item) => item.locale === locale).length;
        const stale = editor.record?.staleLocale === locale;
        const active = editor.locale === locale;
        return (
          <button
            key={locale}
            type="button"
            aria-pressed={active}
            onClick={() => editor.setLocale(locale)}
            className={cn(
              'flex h-8 items-center justify-center gap-2 rounded-sm px-4 whitespace-nowrap touch:h-10',
              active ? 'bg-glass font-medium' : 'text-muted',
            )}
          >
            {t.locales[locale]}
            {missing > 0 && (
              <span className="text-xs text-warn">
                {t.editing.missing} {missing}
              </span>
            )}
            {missing === 0 && stale && <span className="text-xs text-warn">{t.editing.stale}</span>}
          </button>
        );
      })}
    </div>
  );
}
