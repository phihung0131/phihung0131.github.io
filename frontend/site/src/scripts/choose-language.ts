import { LOCALE_KEY } from '../lib/theme-script';
import { $ } from './dom';

function preferredLocale(): 'vi' | 'en' {
  try {
    const saved = localStorage.getItem(LOCALE_KEY);
    if (saved === 'vi' || saved === 'en') return saved;
  } catch {}
  const known = navigator.languages.map((l) => l.slice(0, 2)).find((l) => l === 'vi' || l === 'en');
  return known === 'vi' ? 'vi' : 'en';
}

const link = $<HTMLAnchorElement>(`[data-locale="${preferredLocale()}"]`);
if (link) location.replace(link.href);
