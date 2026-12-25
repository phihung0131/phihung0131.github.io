import { $, $$ } from './dom';

for (const toggle of $$('.tree-toggle'))
  toggle.addEventListener('click', () => {
    const open = toggle.ariaExpanded !== 'true';
    toggle.ariaExpanded = String(open);
    const item = toggle.closest('li');
    if (item) item.dataset.open = String(open);
  });

/* ---------- Drawer ---------- */

const dialog = $<HTMLDialogElement>('#tree-dialog');
const tree = $('[data-tree]');
const column = tree?.parentElement;
if (dialog && tree && column) {
  $('[data-open-tree]')?.addEventListener('click', () => {
    dialog.append(tree);
    dialog.showModal();
  });
  dialog.addEventListener('close', () => column.append(tree));
  window.matchMedia('(min-width: 64rem)').addEventListener('change', () => dialog.close());
}

/* ---------- Table of contents ---------- */

const tocLinks = $$<HTMLAnchorElement>('[data-toc] a');
const headings = tocLinks
  .map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))))
  .filter((heading) => heading !== null);

function markCurrent() {
  const line = window.innerHeight * 0.3;
  const passed = headings.filter((heading) => heading.getBoundingClientRect().top < line);
  const current = passed.at(-1) ?? headings[0];
  for (const link of tocLinks)
    link.toggleAttribute('data-current', link.hash === `#${current?.id}`);
}

if (headings.length > 0) {
  let queued = false;
  const update = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      markCurrent();
    });
  };
  window.addEventListener('scroll', update, { passive: true });
  update();
}
