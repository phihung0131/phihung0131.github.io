import sharp from 'sharp';
import { appIcon } from '../lib/app-icon';

const SIZE = 180;

export async function GET() {
  const png = await sharp(Buffer.from(appIcon()), { density: 300 })
    .resize(SIZE, SIZE)
    .png()
    .toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}
