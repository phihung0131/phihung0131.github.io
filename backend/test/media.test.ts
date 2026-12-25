import { env } from 'cloudflare:workers';
import {
  type EntryRecord,
  MEDIA_LIMITS,
  type MediaRecord,
  type PageRecord,
} from '@portfolio/contract';
import { describe, expect, it } from 'vitest';
import { cleanFile, detectType } from '../src/media/clean';
import { Admin, expectError, pageData, png, pngChunk, projectData } from './helpers';

const bytesOf = (value: string) => Uint8Array.from(value, (ch) => ch.charCodeAt(0));
const textOf = (bytes: Uint8Array) => new TextDecoder('latin1').decode(bytes);
const segment = (marker: number, data: string) =>
  `\xff${String.fromCharCode(marker, 0, data.length + 2)}${data}`;

const FRAME = segment(0xc0, '\x08\x00\x20\x00\x40\x01\x01\x11\x00');
const SCAN = `${segment(0xda, '\x01\x01\x00\x00\x3f\x00')}ab\xff\x00cd\xff\xd0ef`;
const exif = (orientation: string) =>
  segment(
    0xe1,
    `Exif\0\0II*\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0${orientation}\0\0\0\0\0\0\0GPS-SECRET`,
  );
const jpeg = (segments: string) => bytesOf(`\xff\xd8${segments}${FRAME}${SCAN}\xff\xd9`);

describe('cleaning', () => {
  it('drops PNG metadata and trailing data', () => {
    const dirty = png([
      ...pngChunk('eXIf', bytesOf('SECRET')),
      ...pngChunk('tEXt', bytesOf('SECRET')),
    ]);
    const result = cleanFile('image/png', Uint8Array.from([...dirty, ...bytesOf('SECRET')]));
    expect(result).toEqual({ bytes: png(), width: 2, height: 3 });
  });

  it('drops JPEG metadata and a hidden second image, and keeps the orientation', () => {
    const profile = segment(0xe2, 'ICC_PROFILE\0colour');
    const dirty = jpeg(
      exif('\x06') +
        segment(0xe1, 'http://ns.adobe.com/xap SECRET') +
        segment(0xfe, 'SECRET') +
        segment(0xf0, 'SECRET') +
        profile,
    );
    const result = cleanFile('image/jpeg', Uint8Array.from([...dirty, ...jpeg(exif('\x01'))]));
    const text = textOf(result.bytes);
    expect(text).not.toContain('SECRET');
    expect(text).toContain('ICC_PROFILE');
    expect(text.endsWith(`${FRAME}${SCAN}\xff\xd9`)).toBe(true);
    expect(text).toContain('\x01\x12\0\x03\0\0\0\x01\0\x06');
    // Orientation 6 lies on its side.
    expect([result.width, result.height]).toEqual([32, 64]);
  });

  it('drops WebP metadata and its flags', () => {
    const chunk = (type: string, data: string) =>
      `${type}${String.fromCharCode(data.length)}\0\0\0${data}`;
    const image = chunk('VP8L', '\x2f\x01\x00\x00\x00\x00');
    const build = (flags: string, extra: string) => {
      const body = `WEBP${chunk('VP8X', `${flags}\0\0\0\x09\0\0\x04\0\0`)}${image}${extra}`;
      return bytesOf(`RIFF${String.fromCharCode(body.length)}\0\0\0${body}`);
    };
    const dirty = build('\x1c', chunk('EXIF', 'SECRET') + chunk('XMP ', 'SECRET'));
    const result = cleanFile('image/webp', dirty);
    expect(result).toEqual({ bytes: build('\x10', ''), width: 10, height: 5 });

    const frame = (extra: string) => chunk('ANMF', '\0'.repeat(16) + image + extra);
    expect(cleanFile('image/webp', build('\x02', frame(''))).bytes).toEqual(
      build('\x02', frame('')),
    );
    const hidden = build('\x02', frame(chunk('EXIF', 'SECRET')));
    expect(() => cleanFile('image/webp', hidden)).toThrow('metadata');
  });

  it('refuses an AVIF with metadata', () => {
    const box = (type: string, data: string) =>
      `\0\0\0${String.fromCharCode(data.length + 8)}${type}${data}`;
    const file = (item: string) =>
      bytesOf(box('ftyp', 'avif\0\0\0\0avifmif1') + box('meta', item) + box('mdat', 'pixels'));
    expect(detectType(file('av01'))).toBe('image/avif');
    expect(cleanFile('image/avif', file('av01')).bytes).toEqual(file('av01'));
    expect(() => cleanFile('image/avif', file('Exif'))).toThrow('metadata');
    expect(() => cleanFile('image/avif', file(box('uuid', 'SECRET')))).toThrow('metadata');
    const padded = bytesOf(textOf(file('av01')) + box('free', 'SECRET'));
    const cleaned = cleanFile('image/avif', padded).bytes;
    expect(textOf(cleaned)).toBe(textOf(file('av01')) + box('free', '\0'.repeat(6)));
  });

  it.each([
    ['image/png', png()],
    ['image/jpeg', jpeg('')],
  ] as const)('refuses every truncated %s', (type, bytes) => {
    for (let length = 12; length < bytes.length; length++)
      expect(() => cleanFile(type, bytes.slice(0, length)), `${length}`).toThrow();
  });
});

describe('uploads', () => {
  it('are detected from content and stored in KV', async () => {
    const admin = await Admin.signIn();
    const response = await admin.upload(png(), '../a\u202eb.pdf', 'application/pdf');
    const record = await response.json<MediaRecord>();
    expect(record).toMatchObject({ mime: 'image/png', filename: '..ab.pdf' });
    const stored = await env.MEDIA.get(record.id, 'arrayBuffer');
    expect(new Uint8Array(stored as ArrayBuffer)).toEqual(png());

    const file = await admin.request('GET', `/media/${record.id}/file`);
    expect(file.headers.get('Content-Type')).toBe('image/png');
    expect(file.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(file.headers.get('Content-Security-Policy')).toContain('sandbox');
    expect(file.headers.get('Cache-Control')).toContain('private');
    expect(file.headers.get('Content-Disposition')).toContain("filename*=UTF-8''..ab.pdf");
    await file.body?.cancel();
  });

  it.each([
    ['HTML', '<!doctype html><script>alert(1)</script>'],
    ['SVG', '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'],
    ['GIF', 'GIF89a......'],
    ['a damaged PNG', '\x89PNG\r\n\x1a\n<script>alert(1)</script>'],
    ['a damaged PDF', '%PDF-1.7 <script>'],
  ])('refuse %s that claims to be a PNG', async (_, content) => {
    const admin = await Admin.signIn();
    await expectError(await admin.upload(bytesOf(content)), 415, 'unsupported_media');
  });

  it('refuse large files and forms without a file', async () => {
    const admin = await Admin.signIn();
    const large = new Uint8Array(MEDIA_LIMITS.maxBytes + 1);
    await expectError(await admin.upload(large), 413, 'too_large');
    await expectError(await admin.request('POST', '/media', new FormData()), 400, 'invalid_input');
  });
});

it('keeps files that drafts, published copies or revisions use', async () => {
  const admin = await Admin.signIn();
  const { id } = await admin.image();
  const refuse = async () =>
    expectError(await admin.request('DELETE', `/media/${id}`), 409, 'in_use');

  const project = await admin.ok<EntryRecord>('POST', '/entries/project', {
    data: projectData('one', { coverId: id }),
  });
  const path = `/entries/project/${project.id}`;
  await refuse();
  await admin.publish(path, 1);
  await admin.ok('PUT', path, { version: 2, data: projectData('one') });
  await refuse();
  await admin.ok('DELETE', path);

  const page = await admin.ok<PageRecord>('POST', '/pages', {
    parentId: null,
    slug: 'page',
    data: pageData('page', { coverId: id }),
  });
  await admin.ok('PUT', `/pages/${page.id}`, { version: 1, data: pageData('page') });
  await refuse();
  await admin.ok('DELETE', `/pages/${page.id}`);
  await admin.ok('DELETE', `/pages/${page.id}/permanent`);
  await admin.ok('DELETE', `/media/${id}`);
  expect(await env.MEDIA.get(id)).toBeNull();
});
