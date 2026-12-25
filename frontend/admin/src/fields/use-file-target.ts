import { type ClipboardEvent, type DragEvent, useState } from 'react';

export function useFileTarget(onFile?: (file: File) => void) {
  const [dragging, setDragging] = useState(false);
  if (!onFile) return { dragging: false };
  const take = (event: DragEvent | ClipboardEvent, files: FileList) => {
    if (event.defaultPrevented || !files[0]) return;
    event.preventDefault();
    onFile(files[0]);
  };
  return {
    dragging,
    tabIndex: -1,
    onPaste: (event: ClipboardEvent) => take(event, event.clipboardData.files),
    onDragOver: (event: DragEvent) => {
      if (event.defaultPrevented || !event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      setDragging(true);
    },
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
    },
    onDrop: (event: DragEvent) => {
      setDragging(false);
      take(event, event.dataTransfer.files);
    },
  };
}
