import type { DocNode, Locale } from '@portfolio/contract';
import { EditorContent, useEditor } from '@tiptap/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { fieldId } from '@/editing/focus';
import { isEqual } from '@/lib/equal';
import { MediaPicker } from '@/media/picker';
import { useUpload } from '@/media/use-upload';
import { t } from '@/strings';
import { insertBlocks, LISTS, TEXT_STYLES } from './blocks';
import { ContextBar } from './context-bar';
import { fromDoc, toDoc } from './convert';
import { createExtensions } from './extensions';
import { insertImagesAt } from './insert-images';
import { SlashMenu } from './slash-menu';
import { Toolbar } from './toolbar';

type Props = {
  locale: Locale;
  value: DocNode;
  onChange: (doc: DocNode) => void;
};

const imageFiles = (data: DataTransfer | null) =>
  [...(data?.files ?? [])].filter((file) => file.type.startsWith('image/'));

export default function DocEditor({ locale, value, onChange }: Props) {
  const [picking, setPicking] = useState(false);
  const { upload, pending } = useUpload();
  const slashKey = useRef<(event: KeyboardEvent) => boolean>(() => false);
  // What the editor holds now. Any other value came from outside and replaces it.
  const shown = useRef(value);
  const extensions = useMemo(createExtensions, []);
  const blocks = useMemo(() => insertBlocks(() => setPicking(true)), []);

  const editor = useEditor({
    extensions,
    content: fromDoc(value),
    // The rules are in doc.css, so the editor adds no style element of its own.
    injectCSS: false,
    editorProps: {
      attributes: {
        id: fieldId('body', locale),
        lang: locale,
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': t.doc.label(locale),
        class: 'doc min-h-80 px-4 py-4 sm:px-6',
      },
      handleKeyDown: (_view, event) => slashKey.current(event),
      handlePaste: (view, event) => {
        const files = imageFiles(event.clipboardData);
        // Office programs add a picture of copied text. The text is what the author wants.
        if (files.length === 0 || event.clipboardData?.getData('text/plain')) return false;
        insertFiles(files, view.state.selection.from);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        const files = imageFiles(event.dataTransfer);
        if (moved || files.length === 0) return false;
        event.preventDefault();
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
        insertFiles(files, at?.pos ?? view.state.selection.from);
        return true;
      },
    },
    onUpdate: ({ editor: e }) => {
      shown.current = toDoc(e.getJSON());
      onChange(shown.current);
    },
  });

  const insertFiles = (files: File[], position: number) =>
    void insertImagesAt(editor, position, locale, () => upload(files));

  useEffect(() => {
    if (isEqual(value, shown.current)) return;
    shown.current = value;
    editor.commands.setContent(fromDoc(value), { emitUpdate: false });
  }, [editor, value]);

  return (
    <div className="flex h-full min-w-0 flex-col rounded-md border border-edge bg-raised focus-within:border-accent">
      <div className="sticky top-(--editor-top) z-10 rounded-t-md border-b bg-surface">
        <Toolbar editor={editor} blocks={blocks} />
        <ContextBar editor={editor} />
        {pending > 0 && (
          <p role="status" className="border-t px-3 py-1.5 text-muted">
            {t.media.uploading(pending)}
          </p>
        )}
      </div>
      <EditorContent editor={editor} className="flex-1" />
      <SlashMenu editor={editor} blocks={[...TEXT_STYLES, ...LISTS, ...blocks]} onKey={slashKey} />
      {picking && (
        <MediaPicker
          onClose={() => setPicking(false)}
          onPick={(media) => {
            editor.chain().focus().insertImage({ mediaId: media.id, alt: media.alt[locale] }).run();
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}
