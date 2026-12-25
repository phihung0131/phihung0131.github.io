import {
  type BundledLanguage,
  bundledLanguages,
  createCssVariablesTheme,
  createHighlighter,
} from 'shiki';
import { escapeHtml } from './text';

const theme = createCssVariablesTheme({ name: 'site', variablePrefix: '--code-' });
const highlighter = createHighlighter({ themes: [theme], langs: [] });

const isBundled = (language: string): language is BundledLanguage =>
  Object.hasOwn(bundledLanguages, language);

/**
 * Colours become class names, because the content security policy blocks style attributes.
 * Loads the languages first so that the returned function is synchronous.
 */
export async function loadHighlighter(languages: (string | null)[]) {
  const shiki = await highlighter;
  const known = languages.filter((l) => l !== null).filter(isBundled);
  await shiki.loadLanguage(...known);

  return (code: string, language: string | null): string => {
    if (!language || !isBundled(language)) return escapeHtml(code);
    const { tokens } = shiki.codeToTokens(code, { lang: language, theme: 'site' });
    return tokens
      .map((line) =>
        line
          .map(({ content, color }) => {
            const name = /--code-token-([a-z-]+)/.exec(color ?? '')?.[1];
            const text = escapeHtml(content);
            return name ? `<span class="t-${name}">${text}</span>` : text;
          })
          .join(''),
      )
      .join('\n');
  };
}
