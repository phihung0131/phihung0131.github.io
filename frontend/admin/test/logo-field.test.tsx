import type { MediaRecord } from '@portfolio/contract';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FieldProvider } from '@/fields/context';
import { LogoField } from '@/fields/logo';
import { api } from '@/lib/api';
import { t } from '@/strings';
import { stubBackend, withQueries } from './helpers';

vi.mock('@/media/crop/render', () => ({
  openForCrop: async () => ({
    image: new Image(),
    size: { width: 400, height: 100 },
    hasTransparency: false,
  }),
  renderSquare: async (_source: unknown, _view: unknown, _background: unknown, original: File) =>
    new File(['square'], `square-of-${original.name}`, { type: 'image/png' }),
}));
vi.mock('@/media/prepare', () => ({ prepareUpload: async (file: File) => ({ file }) }));

const old: MediaRecord = {
  id: 'old',
  filename: 'old.png',
  mime: 'image/png',
  size: 9,
  width: 400,
  height: 100,
  alt: { vi: '', en: '' },
  createdAt: '2026-01-01T00:00:00.000Z',
};
const context = {
  labels: { logoId: 'Logo' },
  required: [],
  errors: {},
  missing: new Set<string>(),
  staleLocale: null,
  locale: 'vi' as const,
};

let requests: ReturnType<typeof stubBackend>;
const changed = vi.fn();
const upload = vi.spyOn(api.media, 'upload');

beforeEach(() => {
  changed.mockClear();
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL() {} }),
  );
  requests = stubBackend(async ({ url }) =>
    url.endsWith('/file') ? new Response('bytes') : Response.json([old]),
  );
  upload.mockReset();
  upload.mockImplementation(async (file) => ({ ...old, id: 'new', filename: file.name }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Harness() {
  const [value, setValue] = useState<string | null>('old');
  const onChange = (next: string | null) => {
    changed(next);
    setValue(next);
  };
  return (
    <FieldProvider value={context}>
      <LogoField name="logoId" value={value} onChange={onChange} />
    </FieldProvider>
  );
}

const paste = (file: File) =>
  fireEvent.paste(screen.getByRole('button', { name: t.fields.change }), {
    clipboardData: { files: [file] },
  });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

it('uploads nothing and keeps the old logo when cancelled', async () => {
  render(<Harness />, { wrapper: withQueries });
  paste(new File(['x'], 'wide.png', { type: 'image/png' }));
  await screen.findByRole('application', { name: t.crop.frame });
  click(t.common.cancel);
  expect(screen.queryByRole('dialog')).toBeNull();
  await waitFor(() => expect(document.activeElement?.id).toBe('field-logoId'));
  expect(upload).not.toHaveBeenCalled();
  expect(changed).not.toHaveBeenCalled();
});

it('uploads only the square and uses it', async () => {
  render(<Harness />, { wrapper: withQueries });
  paste(new File(['x'], 'wide.png', { type: 'image/png' }));
  await screen.findByRole('application', { name: t.crop.frame });
  expect(upload).not.toHaveBeenCalled();
  click(t.crop.save);
  await waitFor(() => expect(changed).toHaveBeenCalledWith('new'));
  expect(upload).toHaveBeenCalledTimes(1);
  expect(await screen.findByText('square-of-wide.png')).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('cuts the current logo into a new file and leaves the original alone', async () => {
  render(<Harness />, { wrapper: withQueries });
  fireEvent.click(await screen.findByRole('button', { name: t.crop.action }));
  await screen.findByRole('application', { name: t.crop.frame });
  click(t.crop.save);
  await waitFor(() => expect(changed).toHaveBeenCalledWith('new'));
  expect(upload).toHaveBeenCalledTimes(1);
  expect(requests.mock.calls.every(([request]) => request.method === 'GET')).toBe(true);
  expect(await screen.findByText('square-of-old.png')).toBeTruthy();
});
