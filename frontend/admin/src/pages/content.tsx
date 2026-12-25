import { docHasContent, LOCALES, type Locale } from '@portfolio/contract';
import { Copy } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { outline } from '@/doc/convert';
import { LocaleSwitch } from '@/editing/locale-switch';
import { LocaleState, LocalizedField } from '@/fields/localized';
import { cn } from '@/lib/cn';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { useConfirm } from '@/ui/confirm';
import { Menu, MenuItem } from '@/ui/menu';
import { Loading } from '@/ui/state';
import type { PageEditorState } from './page-editor';

const DocEditor = lazy(() => import('@/doc/doc-editor'));

export function PageContent({ editor }: { editor: PageEditorState }) {
  const { data, bind, update, locale: active } = editor;
  const confirm = useConfirm();

  const copyInto = async (locale: Locale, frameOnly: boolean) => {
    const source = data.body[locale === 'vi' ? 'en' : 'vi'];
    const replaces = docHasContent(data.body[locale]);
    const yes =
      !replaces ||
      (await confirm({
        title: t.doc.replaceTitle(locale),
        body: t.doc.replaceBody,
        action: t.doc.replaceAction,
      }));
    if (!yes) return;
    update('body', (body) => ({ ...body, [locale]: frameOnly ? outline(source) : source }));
  };

  return (
    <div className="flex flex-col gap-5 [--editor-top:3.5rem] sm:[--editor-top:8.25rem] sm:@max-3xl:[--editor-top:11.5rem] lg:[--editor-top:4.125rem]">
      <LocalizedField {...bind('title')} />
      <LocaleSwitch editor={editor} className="hidden self-start @3xl:grid @6xl:hidden" />
      <div className="grid gap-5 @6xl:grid-cols-2">
        {LOCALES.map((locale) => (
          <section
            key={locale}
            aria-label={t.doc.label(locale)}
            className={cn('flex min-w-0 flex-col gap-1.5', locale !== active && 'hidden @6xl:flex')}
          >
            <div className="flex min-h-8 items-center gap-2">
              <h2 className="font-medium">{t.doc.label(locale)}</h2>
              <span className="text-xs">
                <LocaleState name="body" locale={locale} />
              </span>
              <CopyMenu
                from={locale === 'vi' ? 'en' : 'vi'}
                disabled={!docHasContent(data.body[locale === 'vi' ? 'en' : 'vi'])}
                onCopy={(frameOnly) => copyInto(locale, frameOnly)}
              />
            </div>
            <Suspense fallback={<Loading />}>
              <DocEditor
                locale={locale}
                value={data.body[locale]}
                onChange={(doc) => update('body', (body) => ({ ...body, [locale]: doc }))}
              />
            </Suspense>
          </section>
        ))}
      </div>
    </div>
  );
}

function CopyMenu({
  from,
  disabled,
  onCopy,
}: {
  from: Locale;
  disabled: boolean;
  onCopy: (frameOnly: boolean) => void;
}) {
  return (
    <Menu
      trigger={
        <Button size="sm" variant="ghost" className="ml-auto text-muted" disabled={disabled}>
          <Copy />
          {t.doc.copyFrom(from)}
        </Button>
      }
    >
      <MenuItem onSelect={() => onCopy(false)}>{t.doc.copyAll}</MenuItem>
      <MenuItem onSelect={() => onCopy(true)}>{t.doc.copyOutline}</MenuItem>
    </Menu>
  );
}
