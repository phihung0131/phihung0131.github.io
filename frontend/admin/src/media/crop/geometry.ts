export type Size = { width: number; height: number };
export type Point = { x: number; y: number };
export type View = Point & { zoom: number };

export const MIN_ZOOM = 0.5;
export const MAX_OUTPUT = 512;
const MIN_DETAIL = 64;

const longSide = ({ width, height }: Size) => Math.max(width, height);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const FIT: View = { zoom: 1, x: 0, y: 0 };

export const fillZoom = (size: Size) => longSide(size) / Math.min(size.width, size.height);

export const fillView = (size: Size): View => ({ zoom: fillZoom(size), x: 0, y: 0 });

export function maxZoom(size: Size) {
  const fill = fillZoom(size);
  return Math.max(fill, Math.min(fill * 4, longSide(size) / MIN_DETAIL));
}

const drawnSize = (size: Size, zoom: number): Size => ({
  width: (size.width / longSide(size)) * zoom,
  height: (size.height / longSide(size)) * zoom,
});

export function clampView(size: Size, view: View): View {
  const zoom = clamp(view.zoom, MIN_ZOOM, maxZoom(size));
  const { width, height } = drawnSize(size, zoom);
  const limitX = Math.abs(width - 1) / 2;
  const limitY = Math.abs(height - 1) / 2;
  return { zoom, x: clamp(view.x, -limitX, limitX), y: clamp(view.y, -limitY, limitY) };
}

export const moveBy = (size: Size, view: View, by: Point): View =>
  clampView(size, { ...view, x: view.x + by.x, y: view.y + by.y });

export function zoomTo(size: Size, view: View, target: number, anchor: Point = { x: 0, y: 0 }) {
  const zoom = clamp(target, MIN_ZOOM, maxZoom(size));
  const ratio = zoom / view.zoom;
  return clampView(size, {
    zoom,
    x: anchor.x - (anchor.x - view.x) * ratio,
    y: anchor.y - (anchor.y - view.y) * ratio,
  });
}

export function placement(size: Size, view: View) {
  const { width, height } = drawnSize(size, view.zoom);
  return { left: 0.5 + view.x - width / 2, top: 0.5 + view.y - height / 2, width, height };
}

export const outputSide = (size: Size, zoom: number) =>
  Math.max(1, Math.min(MAX_OUTPUT, Math.floor(longSide(size) / zoom)));
