import { ascii, type CleanFile, UncleanFile, viewOf } from './bytes';

const ALLOWED_BOXES = ['ftyp', 'meta', 'mdat', 'free', 'skip'];

/**
 * Removing AVIF metadata means rewriting every offset in the file, so a file that has some is
 * refused instead. EXIF items have the type `Exif` and XMP items the type `mime`.
 */
export function cleanAvif(bytes: Uint8Array): CleanFile {
  const cleaned = bytes.slice();
  const view = viewOf(bytes);
  let offset = 0;
  let hasMeta = false;
  while (offset < bytes.length) {
    if (offset + 8 > bytes.length) throw new UncleanFile('Truncated AVIF');
    const length = view.getUint32(offset) || bytes.length - offset;
    const type = ascii(bytes, offset + 4, 4);
    if (length < 8 || offset + length > bytes.length || !ALLOWED_BOXES.includes(type))
      throw new UncleanFile('Unsupported AVIF structure');
    if (type === 'meta') {
      hasMeta = true;
      const text = new TextDecoder('latin1').decode(bytes.subarray(offset, offset + length));
      if (['Exif', 'mime', 'uuid'].some((marker) => text.includes(marker)))
        throw new UncleanFile('This AVIF contains EXIF or XMP metadata. Upload it as PNG or JPEG');
    }
    // Unused space can hold anything. It keeps its length, because other offsets depend on it.
    if (type === 'free' || type === 'skip') cleaned.fill(0, offset + 8, offset + length);
    offset += length;
  }
  if (!hasMeta) throw new UncleanFile('AVIF without an image');
  return { bytes: cleaned, width: null, height: null };
}
