import { crc32, deflateSync } from 'node:zlib';

type Colour = [number, number, number];
/** Receives coordinates from 0 to 1. */
type Painter = (x: number, y: number) => Colour;

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

function drawPng(width: number, height: number, paint: Painter): Buffer {
  const pixels = Buffer.alloc((width * 3 + 1) * height);
  let at = 0;
  for (let y = 0; y < height; y++) {
    at++; // Each row starts with filter type 0.
    for (let x = 0; x < width; x++)
      for (const channel of paint(x / width, y / height)) pixels[at++] = channel;
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2], 8);
  return Buffer.concat([
    Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const mix = (a: Colour, b: Colour, t: number): Colour => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];
const WHITE: Colour = [255, 255, 255];

/** A ring and a dot on a plain colour. */
export const logo = (colour: Colour) =>
  drawPng(256, 256, (x, y) => {
    const distance = Math.hypot(x - 0.5, y - 0.5);
    return distance < 0.1 || (distance > 0.24 && distance < 0.32) ? WHITE : colour;
  });

/** A gradient with a grid of connected nodes. */
export const cover = (from: Colour, to: Colour) =>
  drawPng(1200, 675, (x, y) => {
    const background = mix(from, to, (x + y) / 2);
    const column = (x * 8) % 1;
    const row = (y * 4.5) % 1;
    if (Math.hypot(column - 0.5, row - 0.5) < 0.12) return mix(background, WHITE, 0.75);
    if (Math.abs(row - 0.5) < 0.012 || Math.abs(column - 0.5) < 0.012)
      return mix(background, WHITE, 0.25);
    return background;
  });

/** Used when the owner has no local portrait: a head and shoulders. */
export const silhouette = () =>
  drawPng(800, 1000, (x, y) => {
    const head = Math.hypot(x - 0.5, (y - 0.38) * 1.25) < 0.19;
    const shoulders = Math.hypot((x - 0.5) * 0.9, y - 1.02) < 0.38;
    return head || shoulders ? [71, 85, 105] : mix([226, 232, 240], [148, 163, 184], y);
  });

/** A one-page certificate with a single line of text. */
export function certificatePdf(title: string): Buffer {
  const content = `BT /F1 24 Tf 60 420 Td (${title}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let file = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const offset = file.length;
    file += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const table = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  const size = objects.length + 1;
  return Buffer.from(
    `${file}xref\n0 ${size}\n0000000000 65535 f \n${table}trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${file.length}\n%%EOF\n`,
  );
}
