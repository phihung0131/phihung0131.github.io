import { docHasContent, LOCALES, type Locale, type PageData } from '@portfolio/contract';
import { Tabs } from 'radix-ui';
import { DocView } from '@/doc/doc-view';
import { mediaUrl } from '@/lib/api';
import { t } from '@/strings';
import { Dialog } from '@/ui/dialog';

/** The article as text and structure. The public site adds its own look. */
export function PageArticle({
  data,
  initialLocale = 'vi',
}: {
  data: PageData;
  initialLocale?: Locale;
}) {
  return (
    <Tabs.Root defaultValue={initialLocale}>
      <Tabs.List className="mb-6 flex gap-5 border-b">
        {LOCALES.map((locale) => (
          <Tabs.Trigger
            key={locale}
            value={locale}
            className="-mb-px h-10 border-b-2 border-transparent text-muted data-[state=active]:border-accent data-[state=active]:font-medium data-[state=active]:text-ink touch:h-11"
          >
            {t.locales[locale]}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {LOCALES.map((locale) => (
        <Tabs.Content key={locale} value={locale} lang={locale}>
          {data.coverId && (
            <img
              src={mediaUrl(data.coverId)}
              alt=""
              className="mb-6 max-h-72 w-full rounded-md object-cover"
            />
          )}
          <h3 className="mx-auto max-w-3xl text-3xl leading-tight font-semibold">
            {data.title[locale] || t.common.untitled}
          </h3>
          {data.excerpt[locale] && (
            <p className="mx-auto mt-3 max-w-3xl text-lg text-muted">{data.excerpt[locale]}</p>
          )}
          <div className="mt-6">
            {docHasContent(data.body[locale]) ? (
              <DocView doc={data.body[locale]} />
            ) : (
              <p className="mx-auto max-w-3xl text-muted">{t.pages.previewEmpty}</p>
            )}
          </div>
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}

export const PagePreview = ({
  data,
  initialLocale,
  onClose,
}: {
  data: PageData;
  initialLocale: Locale;
  onClose: () => void;
}) => (
  <Dialog open size="lg" onClose={onClose} title={t.pages.preview}>
    <PageArticle data={data} initialLocale={initialLocale} />
  </Dialog>
);
