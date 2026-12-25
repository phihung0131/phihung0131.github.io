import type { MediaRecord } from '@portfolio/contract';
import { Minus, Plus } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { toast } from 'sonner';
import { cn } from '@/lib/cn';
import { errorMessage, toastError } from '@/lib/errors';
import { t } from '@/strings';
import { Button, IconButton } from '@/ui/button';
import { Dialog } from '@/ui/dialog';
import { useUpload } from '../use-upload';
import { CropFrame } from './frame';
import {
  FIT,
  fillView,
  MIN_ZOOM,
  maxZoom,
  outputSide,
  placement,
  type Size,
  type View,
  zoomTo,
} from './geometry';
import { type Background, type CropSource, openForCrop, renderSquare } from './render';

type Props = {
  file: File;
  returnFocusTo: string;
  onClose: () => void;
  onSaved: (media: MediaRecord) => void;
};

export function CropDialog({ file, returnFocusTo, onClose, onSaved }: Props) {
  const [source, setSource] = useState<(CropSource & { url: string }) | null>(null);
  const [view, setView] = useState(FIT);
  const [background, setBackground] = useState<Background>('white');
  const [saving, setSaving] = useState(false);
  const { upload } = useUpload();

  // biome-ignore lint/correctness/useExhaustiveDependencies: onClose is new on every render, the file is not
  useEffect(() => {
    const url = URL.createObjectURL(file);
    let current = true;
    openForCrop(file)
      .then((opened) => current && setSource({ ...opened, url }))
      .catch((error) => {
        if (!current) return;
        toast.error(t.media.failed(file.name, errorMessage(error)), { duration: 10_000 });
        onClose();
      });
    return () => {
      current = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const save = async () => {
    if (!source) return;
    setSaving(true);
    try {
      const [media] = await upload([await renderSquare(source, view, background, file)]);
      if (media) onSaved(media);
    } catch (error) {
      toastError(error);
    } finally {
      setSaving(false);
    }
  };
  const close = () => !saving && onClose();

  return (
    <Dialog
      open
      size="md"
      onClose={close}
      returnFocusTo={returnFocusTo}
      title={t.crop.title}
      footer={
        <>
          <Button disabled={saving} onClick={close}>
            {t.common.cancel}
          </Button>
          <Button variant="primary" disabled={!source || saving} onClick={save}>
            {saving ? t.common.saving : t.crop.save}
          </Button>
        </>
      }
    >
      {source ? (
        <CropEditor
          source={source}
          view={view}
          onView={setView}
          background={background}
          onBackground={setBackground}
        />
      ) : (
        <p role="status" className="py-24 text-center text-muted">
          {t.common.loading}
        </p>
      )}
    </Dialog>
  );
}

type EditorProps = {
  source: CropSource & { url: string };
  view: View;
  onView: (update: View | ((view: View) => View)) => void;
  background: Background;
  onBackground: (background: Background) => void;
};

function CropEditor({ source, view, onView, background, onBackground }: EditorProps) {
  const { url, size, hasTransparency } = source;
  const id = useId();
  const side = outputSide(size, view.zoom);
  const picture = <Placed url={url} size={size} view={view} />;
  const plate = background === 'white' && 'bg-white';

  return (
    <div className="grid gap-5 pt-1 sm:grid-cols-[20rem_minmax(0,1fr)] sm:gap-6">
      <CropFrame
        size={size}
        onChange={onView}
        describedBy={`${id}-help`}
        className={cn(
          'relative mx-auto aspect-square w-[min(100%,20rem,42dvh)] cursor-move touch-none overflow-hidden rounded-md border border-edge select-none sm:w-full',
          plate ||
            'bg-[repeating-conic-gradient(var(--line)_0_25%,transparent_0_50%)] bg-[length:16px_16px]',
        )}
      >
        {picture}
      </CropFrame>

      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-zoom`} className="font-medium">
            {t.crop.zoom}
          </label>
          <div className="flex items-center gap-1">
            <IconButton
              label={t.crop.zoomOut}
              onClick={() => onView((now) => zoomTo(size, now, now.zoom / 1.1))}
            >
              <Minus />
            </IconButton>
            <input
              id={`${id}-zoom`}
              type="range"
              min={Math.log(MIN_ZOOM)}
              max={Math.log(maxZoom(size))}
              step="any"
              value={Math.log(view.zoom)}
              aria-valuetext={`${Math.round(view.zoom * 100)}%`}
              onChange={(event) => {
                const zoom = Math.exp(event.target.valueAsNumber);
                onView((now) => zoomTo(size, now, zoom));
              }}
              className="h-9 min-w-0 flex-1 cursor-pointer accent-accent touch:h-11"
            />
            <IconButton
              label={t.crop.zoomIn}
              onClick={() => onView((now) => zoomTo(size, now, now.zoom * 1.1))}
            >
              <Plus />
            </IconButton>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => onView(FIT)}>
              {t.crop.fit}
            </Button>
            <Button size="sm" onClick={() => onView(fillView(size))}>
              {t.crop.fill}
            </Button>
          </div>
        </div>

        {hasTransparency && (
          <fieldset>
            <legend className="font-medium">{t.crop.background}</legend>
            <div className="flex flex-wrap gap-x-5">
              {(['white', 'transparent'] as const).map((option) => (
                <label
                  key={option}
                  className="flex cursor-pointer items-center gap-2 py-1.5 touch:min-h-11"
                >
                  <input
                    type="radio"
                    name={`${id}-background`}
                    checked={background === option}
                    onChange={() => onBackground(option)}
                    className="size-4 accent-accent"
                  />
                  {t.crop[option]}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div>
          <p className="mb-1.5 font-medium">{t.crop.preview}</p>
          <div aria-hidden className="flex w-fit overflow-hidden rounded-md border">
            {['scheme-light', 'scheme-dark'].map((scheme) => (
              <div key={scheme} className={cn('bg-surface p-3', scheme)}>
                <div className={cn('relative size-16 overflow-hidden rounded-md', plate)}>
                  {picture}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-[0.8125rem] text-muted">{t.crop.output(side)}</p>
        </div>
      </div>
      <p id={`${id}-help`} className="text-[0.8125rem] text-muted sm:col-span-2">
        {t.crop.help}
      </p>
    </div>
  );
}

const percent = (fraction: number) => `${fraction * 100}%`;

function Placed({ url, size, view }: { url: string; size: Size; view: View }) {
  const { left, top, width, height } = placement(size, view);
  return (
    <img
      src={url}
      alt=""
      draggable={false}
      style={{
        left: percent(left),
        top: percent(top),
        width: percent(width),
        height: percent(height),
      }}
      className="pointer-events-none absolute max-w-none"
    />
  );
}
