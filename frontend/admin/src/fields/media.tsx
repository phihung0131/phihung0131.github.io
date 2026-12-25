import type { MediaRecord } from '@portfolio/contract';
import { ArrowLeft, ArrowRight, FileText, ImagePlus, X } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { fieldId } from '@/editing/focus';
import { mediaUrl } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useMedia } from '@/lib/queries';
import { MediaPicker } from '@/media/picker';
import { t } from '@/strings';
import { Button, IconButton } from '@/ui/button';
import { type FieldProps, useFieldError } from './context';
import { FieldLabel, FieldNote } from './field';
import { useFileTarget } from './use-file-target';

export function MediaThumb({ id, className }: { id: string; className: string }) {
  const record = useMedia().data?.find((item) => item.id === id);
  if (record?.mime === 'application/pdf')
    return (
      <span className={`${className} flex items-center justify-center bg-ink/6 text-muted`}>
        <FileText aria-hidden className="size-6" />
      </span>
    );
  return (
    <img
      src={mediaUrl(id)}
      alt={record?.alt.vi || record?.filename || ''}
      loading="lazy"
      className={`${className} bg-[repeating-conic-gradient(var(--line)_0_25%,transparent_0_50%)] bg-[length:12px_12px] object-contain`}
    />
  );
}

export function MediaField({
  name,
  value,
  onChange,
  allowPdf = false,
  hint,
  actions,
  onFile,
}: FieldProps<string | null> & {
  allowPdf?: boolean;
  hint?: string;
  actions?: ReactNode;
  onFile?: (file: File) => void;
}) {
  const [picking, setPicking] = useState(false);
  const record = useMedia().data?.find((item) => item.id === value);
  const error = useFieldError(name);
  const choose = allowPdf ? t.fields.chooseFile : t.fields.chooseImage;
  const takeFile =
    onFile &&
    ((file: File) => {
      setPicking(false);
      onFile(file);
    });
  const { dragging, ...target } = useFileTarget(takeFile);
  return (
    <div
      {...target}
      className={cn(
        'flex min-w-0 flex-col gap-1.5 rounded-md outline-none',
        dragging && 'bg-glass ring-2 ring-accent ring-offset-4 ring-offset-surface',
      )}
    >
      <FieldLabel name={name} id={`${fieldId(name)}-label`} />
      <div className="flex items-center gap-3">
        {value && <MediaThumb id={value} className="size-20 shrink-0 rounded-md border" />}
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          {record && <span className="max-w-full truncate text-muted">{record.filename}</span>}
          <div className="flex flex-wrap gap-2">
            <Button
              id={fieldId(name)}
              aria-describedby={`${fieldId(name)}-label ${fieldId(name)}-note`}
              size="sm"
              onClick={() => setPicking(true)}
            >
              <ImagePlus />
              {value ? t.fields.change : choose}
            </Button>
            {value && actions}
            {value && (
              <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
                {t.fields.remove}
              </Button>
            )}
          </div>
        </div>
      </div>
      <FieldNote id={`${fieldId(name)}-note`} error={error} hint={hint} />
      {picking && (
        <MediaPicker
          onFile={takeFile}
          allowPdf={allowPdf}
          onClose={() => setPicking(false)}
          onPick={(media: MediaRecord) => {
            onChange(media.id);
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}

export function GalleryField({ name, value, onChange }: FieldProps<string[]>) {
  const [picking, setPicking] = useState(false);
  const error = useFieldError(name);
  const swap = (from: number, to: number) => {
    const next = [...value];
    const [moved] = next.splice(from, 1);
    if (moved) next.splice(to, 0, moved);
    onChange(next);
  };
  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel name={name} id={`${fieldId(name)}-label`} />
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {value.map((id, index) => (
            <li key={id} className="w-32 touch:w-36">
              <MediaThumb id={id} className="h-24 w-full rounded-t-md border border-b-0" />
              <div className="flex justify-between rounded-b-md border bg-raised">
                <IconButton
                  label={t.fields.moveUp}
                  disabled={index === 0}
                  onClick={() => swap(index, index - 1)}
                >
                  <ArrowLeft />
                </IconButton>
                <IconButton
                  label={t.fields.remove}
                  onClick={() => onChange(value.filter((item) => item !== id))}
                >
                  <X />
                </IconButton>
                <IconButton
                  label={t.fields.moveDown}
                  disabled={index === value.length - 1}
                  onClick={() => swap(index, index + 1)}
                >
                  <ArrowRight />
                </IconButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Button
        id={fieldId(name)}
        aria-describedby={`${fieldId(name)}-label ${fieldId(name)}-note`}
        size="sm"
        className="self-start"
        disabled={value.length >= 20}
        onClick={() => setPicking(true)}
      >
        <ImagePlus />
        {t.fields.chooseImage}
      </Button>
      <FieldNote id={`${fieldId(name)}-note`} error={error} />
      {picking && (
        <MediaPicker
          onClose={() => setPicking(false)}
          onPick={(media) => {
            if (!value.includes(media.id)) onChange([...value, media.id]);
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}
