import { type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useRef } from 'react';
import { t } from '@/strings';
import { moveBy, type Point, type Size, type View, zoomTo } from './geometry';

const KEY_ZOOM = 1.1;
const ARROWS: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

type Props = {
  size: Size;
  onChange: (update: (view: View) => View) => void;
  describedBy: string;
  className: string;
  children: ReactNode;
};

const middle = (points: Point[]): Point => ({
  x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
  y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
});
const spread = ([a, b]: Point[]) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0);

export function CropFrame({ size, onChange, describedBy, className, children }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());

  const locate = (event: { clientX: number; clientY: number }): Point => {
    const box = frame.current?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    return {
      x: (event.clientX - box.left) / box.width - 0.5,
      y: (event.clientY - box.top) / box.height - 0.5,
    };
  };

  useEffect(() => frame.current?.focus(), []);

  useEffect(() => {
    const element = frame.current;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const pixels = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : 16;
      const speed = event.ctrlKey ? 0.01 : 0.0015;
      const factor = Math.exp(-event.deltaY * pixels * speed);
      const anchor = locate(event);
      onChange((view) => zoomTo(size, view, view.zoom * factor, anchor));
    };
    element?.addEventListener('wheel', onWheel, { passive: false });
    return () => element?.removeEventListener('wheel', onWheel);
  });

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, locate(event));
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!pointers.current.has(event.pointerId)) return;
    const before = [...pointers.current.values()].slice(0, 2);
    pointers.current.set(event.pointerId, locate(event));
    const after = [...pointers.current.values()].slice(0, 2);
    const from = middle(before);
    const to = middle(after);
    const pinch = spread(before) > 0 ? spread(after) / spread(before) : 1;
    onChange((view) => {
      const moved = moveBy(size, view, { x: to.x - from.x, y: to.y - from.y });
      return pinch === 1 ? moved : zoomTo(size, moved, moved.zoom * pinch, to);
    });
  };
  const release = (event: PointerEvent) => pointers.current.delete(event.pointerId);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const arrow = ARROWS[event.key];
    const step = event.shiftKey ? 0.1 : 0.02;
    if (arrow) onChange((view) => moveBy(size, view, { x: arrow.x * step, y: arrow.y * step }));
    else if (event.key === '+' || event.key === '=')
      onChange((view) => zoomTo(size, view, view.zoom * KEY_ZOOM));
    else if (event.key === '-' || event.key === '_')
      onChange((view) => zoomTo(size, view, view.zoom / KEY_ZOOM));
    else return;
    event.preventDefault();
  };

  return (
    <div
      ref={frame}
      role="application"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard moves and zooms the image here
      tabIndex={0}
      aria-label={t.crop.frame}
      aria-describedby={describedBy}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
      onKeyDown={onKeyDown}
      className={className}
    >
      {children}
    </div>
  );
}
