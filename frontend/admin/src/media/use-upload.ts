import type { MediaRecord } from '@portfolio/contract';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { ApiFailure, api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatBytes } from '@/lib/format';
import { keys } from '@/lib/queries';
import { t } from '@/strings';
import { prepareUpload } from './prepare';

const explain = (error: unknown, file: File) =>
  error instanceof ApiFailure && error.code === 'too_large' && file.type === 'application/pdf'
    ? t.media.pdfTooLarge(formatBytes(file.size))
    : errorMessage(error);

export function useUpload() {
  const client = useQueryClient();
  const [pending, setPending] = useState(0);

  const upload = useCallback(
    async (files: Iterable<File>): Promise<MediaRecord[]> => {
      const list = [...files];
      const done: MediaRecord[] = [];
      setPending((count) => count + list.length);
      for (const source of list) {
        try {
          const { file, width, height } = await prepareUpload(source);
          const record = await api.media.upload(file, width, height);
          done.push(record);
          client.setQueryData<MediaRecord[]>(keys.media, (all) => all && [record, ...all]);
        } catch (error) {
          toast.error(t.media.failed(source.name, explain(error, source)), { duration: 10_000 });
        } finally {
          setPending((count) => count - 1);
        }
      }
      return done;
    },
    [client],
  );

  return { upload, pending };
}
