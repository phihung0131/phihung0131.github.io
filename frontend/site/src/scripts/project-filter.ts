import { $, $$ } from './dom';

const filter = $('[data-filter]');
const status = $('[data-filter-status]');
const buttons = $$('[data-technology]');
const rows = $$('[data-tags]');

function apply(technology: string) {
  for (const button of buttons)
    button.ariaPressed = String(button.dataset.technology === technology);
  for (const row of rows)
    row.hidden = technology !== '' && !JSON.parse(row.dataset.tags ?? '[]').includes(technology);
  const count = rows.filter((row) => !row.hidden).length;
  const { one = '', many = '' } = filter?.dataset ?? {};
  if (status) status.textContent = count === 1 ? one : many.replace('0', String(count));
}

/** The choice stays in the address, so that a filtered list can be shared. */
function choose(technology: string) {
  const url = new URL(location.href);
  if (technology) url.searchParams.set('tech', technology);
  else url.searchParams.delete('tech');
  history.replaceState(null, '', url);
  apply(technology);
}

for (const button of buttons)
  button.addEventListener('click', () => choose(button.dataset.technology ?? ''));

const requested = new URLSearchParams(location.search).get('tech');
if (requested && buttons.some((button) => button.dataset.technology === requested))
  apply(requested);
