import { ascii, type CleanFile, concat, UncleanFile, viewOf } from './bytes';

const HEADER_LENGTH = 12;
const KEPT = new Set(['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ANIM', 'ANMF', 'ICCP']);
/** VP8X flags that announce the EXIF and XMP chunks, which are dropped. */
const METADATA_FLAGS = 0x08 | 0x04;

const readUint24 = (bytes: Uint8Array, at: number) =>
  (bytes[at] ?? 0) | ((bytes[at + 1] ?? 0) << 8) | ((bytes[at + 2] ?? 0) << 16);

function readSize(type: string, data: Uint8Array) {
  if (type === 'VP8X' && data.length >= 10)
    return { width: readUint24(data, 4) + 1, height: readUint24(data, 7) + 1 };
  if (type === 'VP8L' && data.length >= 5) {
    const bits = viewOf(data).getUint32(1, true);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (type === 'VP8 ' && data.length >= 10) {
    const view = viewOf(data);
    return {
      width: view.getUint16(6, true) & 0x3fff,
      height: view.getUint16(8, true) & 0x3fff,
    };
  }
  return null;
}

/** An animation frame holds a 16-byte header and then chunks of its own. */
const FRAME_HEADER = 8 + 16;
const FRAME_CHUNKS = ['VP8 ', 'VP8L', 'ALPH'];

function assertCleanFrame(frame: Uint8Array): void {
  const view = viewOf(frame);
  let offset = FRAME_HEADER;
  while (offset + 8 <= frame.length) {
    if (!FRAME_CHUNKS.includes(ascii(frame, offset, 4)))
      throw new UncleanFile('This animated WebP contains metadata. Upload it without metadata');
    const length = view.getUint32(offset + 4, true);
    offset += 8 + length + (length % 2);
  }
  if (offset !== frame.length) throw new UncleanFile('Damaged WebP');
}

export function cleanWebp(bytes: Uint8Array): CleanFile {
  const view = viewOf(bytes);
  const fileEnd = 8 + view.getUint32(4, true);
  if (fileEnd > bytes.length) throw new UncleanFile('Truncated WebP');
  const parts: Uint8Array[] = [];
  let size: { width: number; height: number } | null = null;
  let offset = HEADER_LENGTH;
  while (offset + 8 <= fileEnd) {
    const type = ascii(bytes, offset, 4);
    const length = view.getUint32(offset + 4, true);
    const end = offset + 8 + length + (length % 2);
    if (end > fileEnd) throw new UncleanFile('Truncated WebP');
    if (KEPT.has(type)) {
      const chunk = bytes.slice(offset, end);
      if (type === 'VP8X') chunk[8] = (chunk[8] ?? 0) & ~METADATA_FLAGS;
      if (type === 'ANMF') assertCleanFrame(chunk);
      size ??= readSize(type, chunk.subarray(8));
      parts.push(chunk);
    }
    offset = end;
  }
  if (!size) throw new UncleanFile('WebP without an image');
  const header = bytes.slice(0, HEADER_LENGTH);
  const cleaned = concat([header, ...parts]);
  viewOf(cleaned).setUint32(4, cleaned.length - 8, true);
  return { bytes: cleaned, ...size };
}
