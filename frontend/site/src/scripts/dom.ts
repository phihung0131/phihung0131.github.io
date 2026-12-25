export const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector);
export const $$ = <T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
) => Array.from(root.querySelectorAll<T>(selector));

/** Reads a message to screen reader users. */
export function announce(message: string) {
  const region = $('#announcer');
  if (region) region.textContent = message;
}
