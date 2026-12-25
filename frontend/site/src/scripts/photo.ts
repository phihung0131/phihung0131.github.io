import { $, $$ } from './dom';

for (const link of $$('.thumbnail')) {
  const thumbnail = $<HTMLImageElement>('img', link);
  const frame = $(`#${link.dataset.openDialog} .photo-frame`);
  const large = frame && $<HTMLImageElement>('img', frame);
  if (!thumbnail || !large) continue;

  frame.style.setProperty('--ratio', String(large.width / large.height));
  frame.style.setProperty('--width', `${large.width}px`);

  const load = async () => {
    large.loading = 'eager';
    try {
      await large.decode();
      frame.dataset.loaded = '';
    } catch {}
  };
  for (const event of ['pointerenter', 'touchstart', 'focus'])
    link.addEventListener(event, load, { once: true, passive: true });

  link.addEventListener('click', () => {
    load();
    if ($('.placeholder', frame) || thumbnail.naturalWidth === 0) return;
    const placeholder = document.createElement('canvas');
    placeholder.className = 'placeholder';
    placeholder.width = thumbnail.naturalWidth;
    placeholder.height = thumbnail.naturalHeight;
    placeholder.getContext('2d')?.drawImage(thumbnail, 0, 0);
    frame.prepend(placeholder);
  });
}
