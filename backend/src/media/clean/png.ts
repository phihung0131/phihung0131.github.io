import { ascii, type CleanFile, concat, UncleanFile, viewOf } from './bytes';

const SIGNATURE_LENGTH = 8;
/** What a decoder needs. Text, time, EXIF and unknown chunks are dropped. */
const KEPT = new Set([
  ...['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'acTL', 'fcTL', 'fdAT'],
  ...['cHRM', 'gAMA', 'iCCP', 'sBIT', 'sRGB', 'cICP', 'mDCV', 'cLLI', 'bKGD', 'pHYs'],
]);

export function cleanPng(bytes: Uint8Array): CleanFile {
  const view = viewOf(bytes);
  const parts = [bytes.subarray(0, SIGNATURE_LENGTH)];
  let offset = SIGNATURE_LENGTH;
  for (let type = ''; type !== 'IEND'; ) {
    if (offset + 12 > bytes.length) throw new UncleanFile('Truncated PNG');
    const end = offset + 12 + view.getUint32(offset);
    if (end > bytes.length) throw new UncleanFile('Truncated PNG');
    type = ascii(bytes, offset + 4, 4);
    if (offset === SIGNATURE_LENGTH && (type !== 'IHDR' || end !== offset + 25))
      throw new UncleanFile('PNG without a header');
    if (KEPT.has(type)) parts.push(bytes.subarray(offset, end));
    offset = end;
  }
  return { bytes: concat(parts), width: view.getUint32(16), height: view.getUint32(20) };
}
