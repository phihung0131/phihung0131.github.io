import { useState } from 'react';
import { toast } from 'sonner';
import { download } from '@/lib/download';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { Dialog } from '@/ui/dialog';

/** Someone, or another tab, saved first. The author decides; nothing is overwritten. */
export function ConflictDialog({
  open,
  text,
  onReload,
  onClose,
}: {
  open: boolean;
  text: () => string;
  onReload: () => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(text()).then(
      () => setCopied(true),
      () => toast.error(t.editing.copyFailed),
    );
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t.editing.conflictTitle}
      description={t.editing.conflictBody}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t.common.close}
          </Button>
          <Button variant="danger" onClick={onReload}>
            {t.editing.conflictReload}
          </Button>
        </>
      }
    >
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="primary" onClick={copy}>
          {copied ? t.editing.conflictCopied : t.editing.conflictCopy}
        </Button>
        <Button
          onClick={() =>
            download(new Blob([text()], { type: 'text/plain' }), 'noi-dung-cua-toi.txt')
          }
        >
          {t.editing.conflictDownload}
        </Button>
      </div>
    </Dialog>
  );
}
