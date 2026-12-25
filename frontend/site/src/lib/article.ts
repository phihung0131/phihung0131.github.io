import type { DocNode, Locale } from '@portfolio/contract';
import { useStrings } from '../i18n/strings';
import { loadHighlighter } from './highlight';
import { pictureHtml } from './media';
import { collectNodes, renderDoc } from './render-doc';

/** Loads the pictures and languages a document needs, then renders it. */
export async function renderArticle(doc: DocNode, locale: Locale) {
  const languages = collectNodes(doc, 'codeBlock').map((node) =>
    typeof node.attrs?.language === 'string' ? node.attrs.language : null,
  );
  const key = (id: string, alt: string) => `${id} ${alt}`;
  const pictures = new Map(
    await Promise.all(
      collectNodes(doc, 'image').map(async ({ attrs }) => {
        const id = String(attrs?.mediaId);
        const alt = String(attrs?.alt ?? '');
        const html = await pictureHtml(id, {
          locale,
          sizes: '(min-width: 48rem) 47.5rem, 100vw',
          ...(alt && { alt }),
        });
        return [key(id, alt), html] as const;
      }),
    ),
  );
  return renderDoc(doc, {
    labels: useStrings(locale).doc,
    image: (id, alt) => pictures.get(key(id, alt)) ?? '',
    highlight: await loadHighlighter(languages),
  });
}
