import type { MediaRecord } from '@portfolio/contract';
import { useMutation } from '@tanstack/react-query';
import { Crop } from 'lucide-react';
import { useState } from 'react';
import { fieldId } from '@/editing/focus';
import { api } from '@/lib/api';
import { toastError } from '@/lib/errors';
import { useMedia } from '@/lib/queries';
import { CropDialog } from '@/media/crop/dialog';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import type { FieldProps } from './context';
import { MediaField } from './media';

export function LogoField(props: FieldProps<string | null>) {
  const [file, setFile] = useState<File | null>(null);
  const record = useMedia().data?.find((item) => item.id === props.value);
  const reopen = useMutation({
    mutationFn: (media: MediaRecord) => api.media.file(media),
    onSuccess: setFile,
    onError: toastError,
  });
  return (
    <>
      <MediaField
        {...props}
        hint={t.crop.fieldHint}
        onFile={setFile}
        actions={
          record && (
            <Button size="sm" disabled={reopen.isPending} onClick={() => reopen.mutate(record)}>
              <Crop />
              {t.crop.action}
            </Button>
          )
        }
      />
      {file && (
        <CropDialog
          file={file}
          returnFocusTo={fieldId(props.name)}
          onClose={() => setFile(null)}
          onSaved={(media) => {
            props.onChange(media.id);
            setFile(null);
          }}
        />
      )}
    </>
  );
}
