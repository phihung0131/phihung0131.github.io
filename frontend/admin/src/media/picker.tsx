import type { MediaRecord } from '@portfolio/contract';
import { t } from '@/strings';
import { Dialog } from '@/ui/dialog';
import { MediaBrowser } from './browser';

export function MediaPicker({
  allowPdf = false,
  onPick,
  onFile,
  onClose,
}: {
  allowPdf?: boolean;
  onPick: (media: MediaRecord) => void;
  onFile?: (file: File) => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      size="lg"
      onClose={onClose}
      title={allowPdf ? t.media.pickFile : t.media.pickImage}
    >
      <MediaBrowser allowPdf={allowPdf} onSelect={onPick} onUploaded={onPick} onFile={onFile} />
    </Dialog>
  );
}
