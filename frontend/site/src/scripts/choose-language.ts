import { $ } from './dom';

/** Uses the language chosen earlier on this site, then the browser's. The links stay as a fallback. */
function preferredLocale(): 'vi' | 'en' {
  try {
    const saved = localStorage.getItem('locale');
    if (saved === 'vi' || saved === 'en') return saved;
  } catch {}
  const known = navigator.languages.map((l) => l.slice(0, 2)).find((l) => l === 'vi' || l === 'en');
  return known === 'vi' ? 'vi' : 'en';
}

const link = $<HTMLAnchorElement>(`[data-locale="${preferredLocale()}"]`);
if (link) location.replace(link.href);
