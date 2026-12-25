import type { MediaRecord } from '@portfolio/contract';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { api, mediaUrl } from '@/lib/api';
import { toastError } from '@/lib/errors';
import { formatBytes, formatDateTime } from '@/lib/format';
import { keys } from '@/lib/queries';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { useConfirm } from '@/ui/confirm';
import { Dialog } from '@/ui/dialog';
import { Input } from '@/ui/input';
import { Labeled } from '@/ui/labeled';

export function MediaDetails({ media, onClose }: { media: MediaRecord; onClose: () => void }) {
  const client = useQueryClient();
  const confirm = useConfirm();
  const [alt, setAlt] = useState(media.alt);
  const isImage = media.mime !== 'application/pdf';

  const save = useMutation({
    mutationFn: () => api.media.setAlt(media.id, alt),
    onError: toastError,
    onSuccess: (next) => {
      client.setQueryData<MediaRecord[]>(keys.media, (all) =>
        all?.map((item) => (item.id === next.id ? next : item)),
      );
      toast.success(t.media.altSaved);
      onClose();
    },
  });
  const remove = useMutation({
    mutationFn: () => api.media.remove(media.id),
    onError: toastError,
    onSuccess: () => {
      client.setQueryData<MediaRecord[]>(keys.media, (all) =>
        all?.filter((item) => item.id !== media.id),
      );
      toast.success(t.list.deleted);
      onClose();
    },
  });
  const askRemove = async () => {
    const yes = await confirm({
      title: t.media.deleteTitle(media.filename),
      body: t.media.deleteBody,
      action: t.common.delete,
      danger: true,
    });
    if (yes) remove.mutate();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={t.media.details}
      footer={
        <>
          <Button className="mr-auto text-danger" disabled={remove.isPending} onClick={askRemove}>
            <Trash2 />
            {t.common.delete}
          </Button>
          {isImage && (
            <Button variant="primary" disabled={save.isPending} onClick={() => save.mutate()}>
              {t.common.save}
            </Button>
          )}
        </>
      }
    >
      {isImage && (
        <img
          src={mediaUrl(media.id)}
          alt={media.alt.vi}
          className="mb-4 max-h-72 w-full rounded-md bg-bg object-contain"
        />
      )}
      <p className="font-medium break-all">{media.filename}</p>
      <p className="text-muted">
        {formatBytes(media.size)}, {formatDateTime(media.createdAt)}
      </p>
      <a
        href={mediaUrl(media.id)}
        target="_blank"
        rel="noreferrer"
        className="mt-1 inline-flex items-center gap-1.5 text-accent underline underline-offset-4 touch:min-h-11"
      >
        <ExternalLink aria-hidden className="size-4" />
        {t.media.open}
      </a>
      {isImage && (
        <div className="mt-4 flex flex-col gap-3">
          <Labeled label={t.media.altVi}>
            {(id) => (
              <Input
                id={id}
                maxLength={300}
                value={alt.vi}
                onChange={(event) => setAlt({ ...alt, vi: event.target.value })}
              />
            )}
          </Labeled>
          <Labeled label={t.media.altEn}>
            {(id) => (
              <Input
                id={id}
                lang="en"
                maxLength={300}
                value={alt.en}
                onChange={(event) => setAlt({ ...alt, en: event.target.value })}
              />
            )}
          </Labeled>
          <p className="text-[0.8125rem] text-muted">{t.media.altHint}</p>
        </div>
      )}
    </Dialog>
  );
}
