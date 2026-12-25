import { describe, expect, it } from 'vitest';
import {
  clampView,
  FIT,
  fillView,
  fillZoom,
  MAX_OUTPUT,
  MIN_ZOOM,
  maxZoom,
  moveBy,
  outputSide,
  placement,
  zoomTo,
} from '@/media/crop/geometry';

const wide = { width: 400, height: 100 };
const tall = { width: 100, height: 400 };
const square = { width: 300, height: 300 };

describe('fit and fill', () => {
  it('shows the whole image and pads the short side', () => {
    expect(placement(wide, FIT)).toEqual({ left: 0, top: 0.375, width: 1, height: 0.25 });
    expect(placement(tall, FIT)).toEqual({ left: 0.375, top: 0, width: 0.25, height: 1 });
  });

  it('covers the whole frame', () => {
    expect(placement(wide, fillView(wide))).toEqual({ left: -1.5, top: 0, width: 4, height: 1 });
    expect(placement(tall, fillView(tall))).toEqual({ left: 0, top: -1.5, width: 1, height: 4 });
  });

  it('is the same for a square image', () => {
    expect(fillView(square)).toEqual(FIT);
  });
});

describe('moving', () => {
  it('keeps the frame covered along a side that is larger than the frame', () => {
    const view = moveBy(wide, fillView(wide), { x: 9, y: 9 });
    expect(placement(wide, view)).toMatchObject({ left: 0, top: 0 });
  });

  it('keeps the image inside the frame along a side that is smaller', () => {
    const { top, height } = placement(wide, moveBy(wide, FIT, { x: 0, y: 9 }));
    expect(top + height).toBeCloseTo(1);
  });
});

describe('zooming', () => {
  it('goes below fit for more padding, and stops at both ends', () => {
    expect(zoomTo(wide, FIT, 0.7).zoom).toBe(0.7);
    expect(zoomTo(wide, FIT, 0).zoom).toBe(MIN_ZOOM);
    expect(zoomTo(wide, FIT, 99).zoom).toBe(maxZoom(wide));
  });

  it('always allows fill, even for a very small image', () => {
    const tiny = { width: 60, height: 20 };
    expect(maxZoom(tiny)).toBe(fillZoom(tiny));
  });

  it('keeps the point under the pointer in place', () => {
    const large = { width: 2000, height: 2000 };
    const anchor = { x: 0.2, y: -0.1 };
    const before = clampView(large, { zoom: 2, x: 0.1, y: 0.1 });
    const after = zoomTo(large, before, 3, anchor);
    expect((anchor.x - after.x) / after.zoom).toBeCloseTo((anchor.x - before.x) / before.zoom);
    expect((anchor.y - after.y) / after.zoom).toBeCloseTo((anchor.y - before.y) / before.zoom);
  });
});

describe('outputSide', () => {
  it('never exceeds the limit', () => {
    expect(outputSide({ width: 4000, height: 3000 }, 1)).toBe(MAX_OUTPUT);
  });

  it('never draws the image larger than its source', () => {
    for (const size of [wide, tall, square, { width: 375, height: 186 }])
      for (const zoom of [MIN_ZOOM, 0.8, 1, 1.37, fillZoom(size), maxZoom(size)]) {
        const drawn = placement(size, { ...FIT, zoom }).width * outputSide(size, zoom);
        expect(drawn).toBeLessThanOrEqual(size.width + 1e-9);
      }
  });

  it('keeps all source pixels when the image is small', () => {
    expect(outputSide(wide, 1)).toBe(400);
    expect(outputSide(wide, 4)).toBe(100);
  });
});
