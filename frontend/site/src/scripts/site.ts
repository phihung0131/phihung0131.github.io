import { THEME_KEY } from '../lib/theme-script';
import { $, $$, announce } from './dom';

const root = document.documentElement;

/** Storage can be blocked. The choice then lasts for the current page only. */
function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

$('[data-theme-toggle]')?.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  remember(THEME_KEY, next);
});

$('[data-switch-language]')?.addEventListener('click', (event) => {
  const link = event.currentTarget as HTMLAnchorElement;
  remember('locale', link.hreflang);
  link.hash = location.hash;
});

/* ---------- Dialogs ---------- */

const openDialog = (id: string) => $<HTMLDialogElement>(`#${id}`)?.showModal();

for (const button of $$('[data-open-dialog]'))
  button.addEventListener('click', () => openDialog(button.dataset.openDialog ?? ''));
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
  dialog.showModal();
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

/* ---------- Copy buttons ---------- */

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
