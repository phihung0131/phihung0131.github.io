import { $, $$ } from './dom';

type Result = { url: string; excerpt: string; meta: { title?: string } };
type Pagefind = {
  init: () => Promise<void>;
  debouncedSearch: (
    query: string,
    options?: object,
    delay?: number,
  ) => Promise<{ results: { data: () => Promise<Result> }[] } | null>;
};

const MAX_RESULTS = 12;
let started = false;

/** Pagefind marks matches with <mark>. Everything else in the excerpt is inserted as text. */
function excerptNodes(excerpt: string): Node[] {
  const parsed = new DOMParser().parseFromString(excerpt, 'text/html');
  return Array.from(parsed.body.childNodes, (node) => {
    if (node.nodeName !== 'MARK') return new Text(node.textContent ?? '');
    const mark = document.createElement('mark');
    mark.textContent = node.textContent;
    return mark;
  });
}

function resultItem(result: Result): HTMLLIElement {
  const link = document.createElement('a');
  link.href = result.url;
  link.className = 'search-link';
  const title = document.createElement('strong');
  title.textContent = result.meta.title ?? result.url;
  const excerpt = document.createElement('span');
  excerpt.append(...excerptNodes(result.excerpt));
  link.append(title, excerpt);
  const item = document.createElement('li');
  item.append(link);
  return item;
}

function moveFocus(dialog: HTMLDialogElement, event: KeyboardEvent) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  const stops = [
    ...$$('.search-input', dialog),
    ...$$('.search-link', dialog).filter((link) => link.offsetParent),
  ];
  const step = event.key === 'ArrowDown' ? 1 : -1;
  const next = stops[stops.indexOf(document.activeElement as HTMLElement) + step];
  event.preventDefault();
  next?.focus();
}

export function startSearch(dialog: HTMLDialogElement) {
  if (started) return;
  started = true;
  const input = $<HTMLInputElement>('.search-input', dialog);
  const status = $('[data-search-status]', dialog);
  const quick = $('[data-search-quick]', dialog);
  const list = $('[data-search-results]', dialog);
  if (!input || !status || !quick || !list) return;

  const {
    pagefind = '',
    oneResult = '',
    manyResults = '',
    none = '',
    unavailable = '',
  } = dialog.dataset;
  let engine: Promise<Pagefind> | null = null;
  const loadEngine = () => {
    engine ??= import(/* @vite-ignore */ pagefind) as Promise<Pagefind>;
    return engine;
  };

  const show = (message: string, items: HTMLLIElement[] = []) => {
    status.textContent = message;
    list.replaceChildren(...items);
    quick.hidden = input.value.trim() !== '';
  };

  async function run() {
    const query = input?.value.trim() ?? '';
    if (!query) return show('');
    try {
      const search = await (await loadEngine()).debouncedSearch(query, {}, 120);
      if (!search) return;
      const results = await Promise.all(search.results.slice(0, MAX_RESULTS).map((r) => r.data()));
      if (input?.value.trim() !== query) return;
      const count = search.results.length;
      const summary = count === 1 ? oneResult : manyResults.replace('0', String(count));
      show(count ? summary : none, results.map(resultItem));
    } catch {
      engine = null;
      show(unavailable);
    }
  }

  input.addEventListener('input', run);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') $('.search-link', list)?.click();
  });
  dialog.addEventListener('keydown', (event) => moveFocus(dialog, event));
  run();
}
