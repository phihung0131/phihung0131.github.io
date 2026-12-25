import { scroll } from 'motion';
// The mini version uses the browser's own animations and is a fraction of the size.
import { animate } from 'motion/mini';

/** The portrait grows slowly inside its frame while the page scrolls. */
const hero = document.querySelector<HTMLElement>('[data-hero]');
if (hero && window.matchMedia('(prefers-reduced-motion: no-preference)').matches)
  scroll(
    animate('[data-hero-photo]', { transform: ['scale(1)', 'scale(1.06)'] }, { ease: 'linear' }),
    { target: hero, offset: ['start start', 'end start'] },
  );
