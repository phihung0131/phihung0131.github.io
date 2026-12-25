import { scroll } from 'motion';
import { animate } from 'motion/mini';
import { $, allowsMotion } from './dom';

const hero = $('[data-hero]');
if (hero && allowsMotion()) {
  const whileLeaving = { target: hero, offset: ['start start', 'end start'] } satisfies Parameters<
    typeof scroll
  >[1];
  const move = (selector: string, transform: string[]) =>
    scroll(animate(selector, { transform }, { ease: 'linear' }), whileLeaving);
  move('[data-hero-photo]', ['scale(1) translateY(0%)', 'scale(1.12) translateY(-6%)']);
  move('[data-hero-name]', ['translateX(0%)', 'translateX(-5%)']);
}
