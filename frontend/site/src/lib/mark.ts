export const MARK_SIZE = 60;
export const MARK = {
  p: 'M0 0H18A18 18 0 0 1 18 36H12V60H0ZM12 12V24H18A6 6 0 0 0 18 12Z',
  h: 'M18 24H48V0H60V60H48V36H18Z',
};

export function markTile(colors: { tile: string; p: string; h: string }): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
    `<rect width="64" height="64" fill="${colors.tile}"/>` +
    `<g transform="translate(12 12) scale(${40 / MARK_SIZE})">` +
    `<path fill="${colors.h}" d="${MARK.h}"/><path fill="${colors.p}" fill-rule="evenodd" d="${MARK.p}"/></g></svg>`
  );
}
