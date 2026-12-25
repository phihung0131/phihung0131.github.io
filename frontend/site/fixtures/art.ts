import sharp from 'sharp';

/** Placeholder pictures drawn from simple shapes. Nothing here shows a real place or brand. */
const INK = '#121819';
const CONCRETE = '#d5d9d7';
const SHADE = '#aeb6b3';
const GLASS = '#5f7f75';
const LEAF = '#9dbb93';

const rect = (x: number, y: number, w: number, h: number, fill: string, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const range = (count: number) => Array.from({ length: count }, (_, i) => i);

const facade = () =>
  rect(0, 0, 1600, 1000, INK) +
  range(8)
    .flatMap((col) =>
      range(5).map((row) =>
        rect(
          col * 200 + 8,
          row * 200 + 8,
          184,
          184,
          (col * 3 + row * 5) % 7 < 2 ? LEAF : GLASS,
          `opacity="${0.35 + ((col + row * 2) % 5) * 0.14}"`,
        ),
      ),
    )
    .join('') +
  rect(1140, 0, 460, 1000, CONCRETE) +
  `<path d="M1140 1000 L1600 420 L1600 1000Z" fill="${SHADE}"/>`;

const stairs = () =>
  rect(0, 0, 1600, 1000, CONCRETE) +
  range(9)
    .map((i) => rect(i * 178, 900 - i * 100, 1600 - i * 178, 100, i % 2 ? SHADE : '#c2c9c6'))
    .join('') +
  range(9)
    .map((i) => rect(i * 178, 900 - i * 100, 1600 - i * 178, 6, INK))
    .join('') +
  rect(1330, 0, 14, 1000, GLASS);

const plan = () =>
  rect(0, 0, 1600, 1000, '#22302d') +
  `<g fill="none" stroke="#dfe6e2" stroke-width="10"><path d="M200 160H1000V420H1400V840H620V640H200Z"/>` +
  `<path d="M200 420H520M660 420H1000M620 640V560M1000 420V560M1000 700V840M620 160V290"/></g>` +
  `<g fill="none" stroke="${LEAF}" stroke-width="4"><path d="M520 420A140 140 0 0 1 660 560M1000 560A140 140 0 0 1 1140 700"/>` +
  range(11)
    .map((i) => `<path d="M${1080 + i * 26} 480V600"/>`)
    .join('') +
  '</g>';

const arches = () =>
  rect(0, 0, 1600, 1000, '#b9c6c0') +
  range(5)
    .map(
      (i) =>
        `<path d="M${40 + i * 310} 1000V520a140 140 0 0 1 280 0V1000Z" fill="${INK}"/>` +
        `<path d="M${90 + i * 310} 1000V540a115 115 0 0 1 230 0V1000Z" fill="${i % 2 ? GLASS : '#3d5951'}"/>`,
    )
    .join('') +
  rect(0, 210, 1600, 12, INK);

const towers = () =>
  rect(0, 0, 1600, 1000, '#e2e5e4') +
  [
    [120, 340, 300, SHADE],
    [480, 120, 260, INK],
    [800, 460, 340, GLASS],
    [1200, 220, 280, '#3d5951'],
  ]
    .map(([x, y, w, fill]) => rect(Number(x), Number(y), Number(w), 1000, String(fill)))
    .join('') +
  range(12)
    .map((i) => rect(500, 160 + i * 68, 220, 8, SHADE))
    .join('') +
  range(8)
    .map((i) => rect(1220 + i * 32, 240, 6, 760, LEAF))
    .join('');

const COVERS = { facade, stairs, plan, arches, towers };
export type Cover = keyof typeof COVERS;

const LOGOS = [
  `<rect width="200" height="200" fill="${INK}"/><path d="M40 150V60l60 50 60-50v90" fill="none" stroke="#fff" stroke-width="20"/>`,
  `<rect width="200" height="200" fill="#e2e5e4"/><circle cx="100" cy="100" r="62" fill="#3d5951"/><rect x="92" width="16" height="200" fill="#e2e5e4"/>`,
  `<rect width="200" height="200" fill="#3d5951"/><path d="M40 160L100 40l60 120Z" fill="#e2e5e4"/><path d="M76 160l24-48 24 48Z" fill="#3d5951"/>`,
  `<rect width="200" height="200" fill="#fff"/><g fill="${INK}"><rect x="40" y="40" width="54" height="54"/><rect x="106" y="106" width="54" height="54"/></g><rect x="106" y="40" width="54" height="54" fill="${LEAF}"/>`,
  `<rect width="200" height="200" fill="${LEAF}"/><path d="M50 50h100v24H74v26h60v24H74v26h76v24H50Z" fill="${INK}"/>`,
];

const render = (width: number, height: number, body: string) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`,
    ),
  )
    .png()
    .toBuffer();

export const drawCover = (cover: Cover) => render(1600, 1000, COVERS[cover]());
export const drawLogo = (index: number) => render(200, 200, LOGOS[index % LOGOS.length] ?? '');
export const drawPortrait = () =>
  render(
    1024,
    1536,
    range(6)
      .map((i) => rect(i * 120, 0, 108, 1536, i % 2 ? GLASS : '#7d9a90'))
      .join('') +
      rect(700, 0, 324, 1536, CONCRETE) +
      rect(0, 420, 700, 14, INK) +
      rect(150, 760, 760, 776, INK),
  );
