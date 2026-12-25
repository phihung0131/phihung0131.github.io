import { MEDIA_LIMITS, type MediaRecord } from '@portfolio/contract';
import { FileText, Upload } from 'lucide-react';
import { type DragEvent, useRef, useState } from 'react';
import { mediaUrl } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatBytes } from '@/lib/format';
import { useMedia } from '@/lib/queries';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Empty, Loaded } from '@/ui/state';
import { useUpload } from './use-upload';

/** SVG is accepted here because it becomes a PNG before the upload. */
const IMAGE_TYPES = [
  ...MEDIA_LIMITS.types.filter((type) => type.startsWith('image/')),
  'image/svg+xml',
].join();

type Props = {
  allowPdf: boolean;
  onSelect: (media: MediaRecord) => void;
  /** Called when exactly one new file was uploaded, so that it can be used at once. */
  onUploaded?: (media: MediaRecord) => void;
  selectedId?: string | null;
};

/** Search, upload and choose. Used by the library screen and by the picker dialog. */
export function MediaBrowser({ allowPdf, onSelect, onUploaded, selectedId }: Props) {
  const query = useMedia();
  const { upload, pending } = useUpload();
  const [search, setSearch] = useState('');
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const add = async (files: Iterable<File>) => {
    const done = await upload(files);
    if (done.length === 1 && done[0]) onUploaded?.(done[0]);
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void add(event.dataTransfer.files);
  };
  const matches = (media: MediaRecord) =>
    (allowPdf || media.mime !== 'application/pdf') &&
    `${media.filename} ${media.alt.vi} ${media.alt.en}`
      .toLocaleLowerCase('vi')
      .includes(search.trim().toLocaleLowerCase('vi'));

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: dropping is an extra way in; the button does the same
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={onDrop}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t.media.search}
          aria-label={t.media.search}
          className="min-w-48 flex-1"
        />
        <Button variant="primary" disabled={pending > 0} onClick={() => input.current?.click()}>
          <Upload />
          {t.media.upload}
        </Button>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          accept={allowPdf ? `${IMAGE_TYPES},application/pdf` : IMAGE_TYPES}
          onChange={(event) => {
            void add(event.target.files ?? []);
            event.target.value = '';
          }}
        />
      </div>
      <p
        role="status"
        className={cn(
          'rounded-md border border-dashed border-edge px-4 py-3 text-muted',
          dragging && 'border-accent bg-glass text-ink',
        )}
      >
        {pending > 0
          ? t.media.uploading(pending)
          : dragging
            ? t.media.dropActive
            : t.media.dropHint}
      </p>
      <Loaded query={query}>
        {(all) => {
          const shown = all.filter(matches);
          if (shown.length === 0)
            return <Empty title={all.length === 0 ? t.media.empty : t.media.emptyFiltered} />;
          return (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3">
              {shown.map((media) => (
                <li key={media.id}>
                  <MediaTile
                    media={media}
                    selected={media.id === selectedId}
                    onSelect={() => onSelect(media)}
                  />
                </li>
              ))}
            </ul>
          );
        }}
      </Loaded>
    </div>
  );
}

function MediaTile({
  media,
  selected,
  onSelect,
}: {
  media: MediaRecord;
  selected: boolean;
  onSelect: () => void;
}) {
  const isPdf = media.mime === 'application/pdf';
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'block w-full overflow-hidden rounded-md border bg-raised text-left hover:border-accent',
        selected && 'border-accent outline-1 outline-accent',
      )}
    >
      <span className="flex h-28 items-center justify-center bg-bg">
        {isPdf ? (
          <FileText aria-hidden className="size-8 text-muted" />
        ) : (
          <img
            src={mediaUrl(media.id)}
            alt=""
            loading="lazy"
            className="size-full object-contain"
          />
        )}
      </span>
      <span className="block px-2.5 py-2">
        <span className="block truncate">{media.filename}</span>
        <span className="block text-xs text-muted">
          {formatBytes(media.size)}
          {media.width && media.height ? `, ${media.width} × ${media.height}` : ''}
        </span>
        {!isPdf && !(media.alt.vi && media.alt.en) && (
          <span className="block text-xs text-warn">{t.media.altMissing}</span>
        )}
      </span>
    </button>
  );
}
