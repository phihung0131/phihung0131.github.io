import { $$, allowsMotion } from './dom';

const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const START_LINE = 0.88;
const PREPARE_LINE = 1.4;
const STAGGER = 70;
const MAX_STAGGER = 420;
const IDLE_AFTER = 140;

type Item = { element: HTMLElement; animations: Animation[] };

const RISE = [{ opacity: 0, transform: 'translateY(2rem)' }, {}];
const DRAW = [{ transform: 'scaleX(0)' }, {}];
const LINE = [{ transform: 'translateY(125%)' }, {}];
const COVER = [{ clipPath: 'inset(100% 0 0)' }, { clipPath: 'inset(0)' }];
const WIDEN = [{ clipPath: 'inset(3rem var(--page-margin))' }, { clipPath: 'inset(0)' }];

function animate(
  target: Element,
  keyframes: Keyframe[],
  duration: number,
  delay = 0,
  pseudoElement?: string,
): Animation {
  const animation = target.animate(keyframes, {
    duration,
    delay,
    easing: EASE,
    fill: 'backwards',
    pseudoElement,
  });
  animation.pause();
  return animation;
}

function prepare(element: HTMLElement): Animation[] {
  switch (element.dataset.reveal) {
    case 'title':
      return Array.from(element.children, (line) => animate(line, LINE, 1000));
    case 'rule':
      return [animate(element, DRAW, 1200, 0, '::before')];
    case 'band':
      return [animate(element, WIDEN, 1200, 0, '::before')];
    case 'row': {
      const named = $$('[data-part]', element);
      const parts = named.length > 0 ? named : Array.from(element.children);
      return [
        animate(element, DRAW, 1100, 0, '::before'),
        ...parts.map((part, index) =>
          animate(part, RISE, 900, Math.min(index * STAGGER, MAX_STAGGER)),
        ),
        ...$$('.row-cover', element).map((cover) => animate(cover, COVER, 1100, 150)),
      ];
    }
    default:
      return [animate(element, RISE, 1000)];
  }
}

function startReveals() {
  const inWindow = (element: Element) => element.getBoundingClientRect().top < window.innerHeight;
  let waiting: Item[] = $$('[data-reveal]:not(details *)')
    .filter((element) => !inWindow(element))
    .map((element) => ({ element, animations: [] }));

  const release = (item: Item) => {
    for (const animation of item.animations) animation.cancel();
    item.animations = [];
  };
  const play = (item: Item, order: number) => {
    if (item.animations.length === 0) item.animations = prepare(item.element);
    for (const animation of item.animations) {
      const { delay = 0 } = animation.effect?.getTiming() ?? {};
      animation.effect?.updateTiming({ delay: delay + Math.min(order * STAGGER, MAX_STAGGER) });
      animation.play();
    }
  };

  function update(startLine: number) {
    const height = window.innerHeight;
    const boxes = waiting.map(({ element }) => element.getBoundingClientRect());
    let order = 0;
    waiting = waiting.filter((item, index) => {
      const { top, bottom } = boxes[index] ?? { top: 0, bottom: 0 };
      if (bottom < 0) {
        release(item);
        return false;
      }
      if (top < height * startLine) {
        play(item, order++);
        return false;
      }
      if (top > height * PREPARE_LINE) release(item);
      else if (item.animations.length === 0) item.animations = prepare(item.element);
      return true;
    });
  }

  let idle = 0;
  function stop() {
    update(1);
    waiting.forEach(release);
  }
  function onScroll() {
    update(START_LINE);
    window.clearTimeout(idle);
    if (waiting.length > 0) idle = window.setTimeout(stop, IDLE_AFTER);
    else window.removeEventListener('scroll', onScroll);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('beforeprint', () => {
    for (const animation of document.getAnimations()) animation.cancel();
    waiting = [];
  });
}

if (allowsMotion()) startReveals();
