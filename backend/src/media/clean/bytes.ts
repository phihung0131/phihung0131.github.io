/** A file without private metadata. The size in pixels is null when the format hides it. */
export type CleanFile = { bytes: Uint8Array; width: number | null; height: number | null };

/** The file is damaged, or holds metadata that cannot be removed. */
export class UncleanFile extends Error {}

export const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

export const viewOf = (bytes: Uint8Array) =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

export function concat(parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
