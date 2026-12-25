import { LOCALE_KEY, THEME_KEY } from '../lib/theme-script';
import { $, $$, allowsMotion, announce, showDialog } from './dom';
import './reveal';

const root = document.documentElement;

function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

async function showTheme(theme: string, button: HTMLElement) {
  const apply = () => {
    root.dataset.theme = theme;
  };
  if (!document.startViewTransition || !allowsMotion()) return apply();
  root.dataset.themeSwitch = '';
  const transition = document.startViewTransition(apply);
  const { left, top, width, height } = button.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  transition.ready
    .then(() =>
      root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: 650,
          easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      ),
    )
    .catch(() => {});
  await transition.finished;
  delete root.dataset.themeSwitch;
}

$('[data-theme-toggle]')?.addEventListener('click', (event) => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  remember(THEME_KEY, next);
  showTheme(next, event.currentTarget as HTMLElement);
});

const sectionLinks = $$<HTMLAnchorElement>('[data-section]').flatMap((link) => {
  const section = document.getElementById(link.dataset.section ?? '');
  return section ? [{ link, section }] : [];
});

function updateHeader() {
  root.toggleAttribute('data-scrolled', window.scrollY > 24);
  const line = window.innerHeight * 0.4;
  const current = sectionLinks.findLast(
    ({ section }) => section.getBoundingClientRect().top < line,
  )?.section;
  const isInside = current && current.getBoundingClientRect().bottom > line;
  for (const { link, section } of sectionLinks)
    if (isInside && section === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
}
window.addEventListener('scroll', updateHeader, { passive: true });
updateHeader();

$('[data-switch-language]')?.addEventListener('click', (event) => {
  const link = event.currentTarget as HTMLAnchorElement;
  remember(LOCALE_KEY, link.hreflang);
  link.hash = location.hash;
});

for (const opener of $$('[data-open-dialog]'))
  opener.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const dialog = $<HTMLDialogElement>(`#${opener.dataset.openDialog}`);
    if (dialog) showDialog(dialog);
  });
for (const link of $$('[data-close-dialog]'))
  link.addEventListener('click', () => link.closest('dialog')?.close());
for (const dialog of $$<HTMLDialogElement>('dialog'))
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

async function openSearch() {
  const dialog = $<HTMLDialogElement>('#search');
  if (!dialog || dialog.open) return;
  for (const other of $$<HTMLDialogElement>('dialog[open]')) other.close();
  showDialog(dialog);
  const { startSearch } = await import('./search');
  startSearch(dialog);
}
$('[data-open-search]')?.addEventListener('click', openSearch);
document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    openSearch();
  }
});

async function copy(button: HTMLElement, text: string) {
  const { copyDone = '', copyFailed = '' } = document.body.dataset;
  const ok = await navigator.clipboard.writeText(text).then(
    () => true,
    () => false,
  );
  announce(ok ? copyDone : copyFailed);
  if (ok) button.dataset.copied = '';
  const label = button.matches('[data-copy-code]') ? button.textContent : null;
  if (label !== null) button.textContent = ok ? copyDone : copyFailed;
  setTimeout(() => {
    delete button.dataset.copied;
    if (label !== null) button.textContent = label;
    announce('');
  }, 2000);
}
for (const button of $$('[data-copy]'))
  button.addEventListener('click', () => copy(button, button.dataset.copy ?? ''));
for (const button of $$('[data-copy-code]'))
  button.addEventListener('click', () => {
    if (button.dataset.copied === undefined)
      copy(button, button.closest('.code')?.querySelector('code')?.textContent ?? '');
  });
