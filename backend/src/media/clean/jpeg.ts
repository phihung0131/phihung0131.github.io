import { ascii, type CleanFile, concat, UncleanFile, viewOf } from './bytes';

const MARKER = { SOF: 0xc0, DHT: 0xc4, JPG: 0xc8, DAC: 0xcc, EOI: 0xd9, SOS: 0xda, EXP: 0xdf };
const APP1 = 0xe1;
const APP2 = 0xe2;
const APP14 = 0xee;

const isFrameHeader = (marker: number) =>
  marker >= MARKER.SOF &&
  marker <= 0xcf &&
  marker !== MARKER.DHT &&
  marker !== MARKER.JPG &&
  marker !== MARKER.DAC;

/** Decoding tables, the colour profile and the Adobe colour transform. Everything else is dropped. */
function isKept(bytes: Uint8Array, offset: number, marker: number): boolean {
  if (marker === MARKER.DHT || marker === MARKER.DAC || isFrameHeader(marker)) return true;
  if (marker >= MARKER.SOS && marker <= MARKER.EXP) return true;
  if (marker === APP2) return ascii(bytes, offset + 4, 11) === 'ICC_PROFILE';
  return marker === APP14 && ascii(bytes, offset + 4, 5) === 'Adobe';
}

/** Reads the EXIF orientation, or 1 (upright) when there is none. */
function readOrientation(segment: Uint8Array): number {
  const TIFF = 10;
  if (ascii(segment, 4, 6) !== 'Exif\0\0' || segment.length < TIFF + 8) return 1;
  const view = viewOf(segment);
  const little = ascii(segment, TIFF, 2) === 'II';
  const directory = TIFF + view.getUint32(TIFF + 4, little);
  if (directory + 2 > segment.length) return 1;
  const count = view.getUint16(directory, little);
  for (let i = 0; i < count; i++) {
    const entry = directory + 2 + i * 12;
    if (entry + 12 > segment.length) return 1;
    if (view.getUint16(entry, little) !== 0x0112) continue;
    const value = view.getUint16(entry + 8, little);
    return value >= 1 && value <= 8 ? value : 1;
  }
  return 1;
}

/** An EXIF segment that holds the orientation and nothing else. */
const orientationSegment = (orientation: number) =>
  Uint8Array.from([
    ...[0xff, APP1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0],
    ...[0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1],
    ...[0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0],
    ...[0, 0, 0, 0],
  ]);

/** Finds the marker that ends the compressed data. Stuffed bytes and restart markers belong to it. */
function endOfScan(bytes: Uint8Array, start: number): number {
  let at = bytes.indexOf(0xff, start);
  while (at !== -1 && at + 1 < bytes.length) {
    const next = bytes[at + 1] as number;
    if (next !== 0 && next !== 0xff && (next < 0xd0 || next > 0xd7)) return at;
    at = bytes.indexOf(0xff, next === 0xff ? at + 1 : at + 2);
  }
  throw new UncleanFile('Truncated JPEG');
}

export function cleanJpeg(bytes: Uint8Array): CleanFile {
  const view = viewOf(bytes);
  const parts: Uint8Array[] = [];
  let size: { width: number; height: number } | null = null;
  let orientation = 1;
  let offset = 2;
  for (;;) {
    while (bytes[offset] === 0xff && bytes[offset + 1] === 0xff) offset++;
    const marker = bytes[offset + 1] ?? 0;
    if (bytes[offset] !== 0xff) throw new UncleanFile('Damaged JPEG');
    // Anything after this marker, such as a hidden second photo, is dropped.
    if (marker === MARKER.EOI) break;
    if (offset + 4 > bytes.length) throw new UncleanFile('Truncated JPEG');
    let end = offset + 2 + view.getUint16(offset + 2);
    if (end < offset + 4 || end > bytes.length) throw new UncleanFile('Truncated JPEG');
    if (marker === APP1 && orientation === 1)
      orientation = readOrientation(bytes.subarray(offset, end));
    if (isFrameHeader(marker) && end >= offset + 9)
      size = { height: view.getUint16(offset + 5), width: view.getUint16(offset + 7) };
    if (marker === MARKER.SOS) end = endOfScan(bytes, end);
    if (isKept(bytes, offset, marker)) parts.push(bytes.subarray(offset, end));
    offset = end;
  }
  if (!size) throw new UncleanFile('JPEG without an image');
  if (orientation !== 1) parts.unshift(orientationSegment(orientation));
  const sideways = orientation >= 5;
  return {
    bytes: concat([Uint8Array.of(0xff, 0xd8), ...parts, Uint8Array.of(0xff, MARKER.EOI)]),
    width: sideways ? size.height : size.width,
    height: sideways ? size.width : size.height,
  };
}
