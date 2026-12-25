import { LOCALES, type Locale, type LocalizedText } from '@portfolio/contract';
import type { ReactNode } from 'react';
import { fieldId } from '@/editing/focus';
import { cn } from '@/lib/cn';
import { t } from '@/strings';
import { type FieldProps, useFields } from './context';
import { FieldLabel, FieldNote } from './field';

type Props = FieldProps<LocalizedText> & { multiline?: boolean; hint?: string };

/** One text in both languages: two joined panes side by side, or one pane on narrow screens. */
export function LocalizedField({ name, value, onChange, multiline, hint }: Props) {
  const { labels, required, errors } = useFields();
  const labelId = `${fieldId(name)}-label`;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be laid out as a flex container consistently
    <div role="group" aria-labelledby={labelId} className="flex min-w-0 flex-col gap-1.5">
      <FieldLabel name={name} id={labelId} required={required.includes(name)} />
      <LocalePair>
        {(locale) => {
          const id = fieldId(name, locale);
          const error = errors[`${name}.${locale}`] ?? errors[name];
          const control = {
            id,
            lang: locale,
            value: value[locale],
            'aria-label': `${labels[name]} (${t.locales[locale]})`,
            'aria-invalid': error !== undefined,
            'aria-describedby': `${id}-note`,
            onChange: (event: { target: { value: string } }) =>
              onChange({ ...value, [locale]: event.target.value }),
          };
          const style =
            'block w-full bg-transparent px-3 outline-none touch:text-base placeholder:text-muted';
          return (
            <Pane name={name} locale={locale} invalid={error !== undefined}>
              {multiline ? (
                <textarea
                  {...control}
                  className={cn(
                    style,
                    'field-sizing-content max-h-[60dvh] min-h-28 resize-y pb-2.5',
                  )}
                />
              ) : (
                <input {...control} className={cn(style, 'h-9 pb-1 touch:h-10')} />
              )}
              <div className="px-3 empty:hidden [&>p]:pb-2">
                <FieldNote id={`${id}-note`} error={error} />
              </div>
            </Pane>
          );
        }}
      </LocalePair>
      <FieldNote id={`${fieldId(name)}-note`} hint={hint} />
    </div>
  );
}

export function LocalePair({ children }: { children: (locale: Locale) => ReactNode }) {
  const { locale: active } = useFields();
  return (
    <div className="grid rounded-md border border-edge bg-raised @3xl:grid-cols-2 @3xl:divide-x @3xl:divide-edge">
      {LOCALES.map((locale) => (
        <div key={locale} className={cn('min-w-0', locale !== active && 'hidden @3xl:block')}>
          {children(locale)}
        </div>
      ))}
    </div>
  );
}

/** The language name and its state, above the text. */
function Pane({
  name,
  locale,
  invalid,
  children,
}: {
  name: string;
  locale: Locale;
  invalid: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'h-full rounded-[3px] focus-within:shadow-[inset_0_0_0_2px_var(--accent)]',
        invalid && 'shadow-[inset_0_0_0_1px_var(--danger)]',
      )}
    >
      <div className="flex items-center gap-2 px-3 pt-1.5 text-xs text-muted">
        <span aria-hidden>{t.localeShort[locale]}</span>
        <LocaleState name={name} locale={locale} />
      </div>
      {children}
    </div>
  );
}

export function LocaleState({ name, locale }: { name: string; locale: Locale }) {
  const { missing, staleLocale } = useFields();
  if (missing.has(`${name}.${locale}`))
    return <span className="font-medium text-warn">{t.editing.missing}</span>;
  if (staleLocale === locale) return <span className="text-warn">{t.editing.stale}</span>;
  return null;
}
