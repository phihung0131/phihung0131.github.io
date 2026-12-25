export const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector);
export const $$ = <T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
) => Array.from(root.querySelectorAll<T>(selector));

export function showDialog(dialog: HTMLDialogElement) {
  const root = document.documentElement;
  root.style.setProperty('--scrollbar', `${window.innerWidth - root.clientWidth}px`);
  dialog.showModal();
}

export function announce(message: string) {
  const region = $('#announcer');
  if (region) region.textContent = message;
}

export const allowsMotion = () =>
  window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
