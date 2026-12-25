import type { Editor } from '@tiptap/core';
import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';
import { t } from '@/strings';
import type { BlockCommand } from './blocks';
import { matchBlocks, readSlash, type SlashQuery } from './slash';

const MENU_HEIGHT = 288;

type Props = {
  editor: Editor;
  blocks: BlockCommand[];
  /** The editor asks here first. A true result means that the menu used the key. */
  onKey: RefObject<(event: KeyboardEvent) => boolean>;
};

/** Typing / lists the blocks. Focus stays in the text, so typing narrows the list. */
export function SlashMenu({ editor, blocks, onKey }: Props) {
  const [query, setQuery] = useState<SlashQuery | null>(null);
  const [index, setIndex] = useState(0);
  const dismissed = useRef<number | null>(null);
  const id = `slash-${editor.instanceId}`;

  useEffect(() => {
    const update = () => {
      const next = editor.isFocused ? readSlash(editor) : null;
      if (!next) dismissed.current = null;
      setQuery(next && next.from !== dismissed.current ? next : null);
      setIndex(0);
    };
    const close = () => setQuery(null);
    editor.on('update', update);
    editor.on('selectionUpdate', update);
    editor.on('blur', close);
    return () => {
      editor.off('update', update);
      editor.off('selectionUpdate', update);
      editor.off('blur', close);
    };
  }, [editor]);

  const items = query ? matchBlocks(blocks, query.text) : [];
  const open = query !== null && items.length > 0;

  const choose = (block: BlockCommand | undefined) => {
    if (!query || !block) return;
    editor.chain().focus().deleteRange({ from: query.from, to: query.to }).run();
    setQuery(null);
    block.run(editor);
  };

  useLayoutEffect(() => {
    onKey.current = (event) => {
      if (!open) return false;
      if (event.key === 'ArrowDown') setIndex((index + 1) % items.length);
      else if (event.key === 'ArrowUp') setIndex((index - 1 + items.length) % items.length);
      else if (event.key === 'Enter' || event.key === 'Tab') choose(items[index]);
      else if (event.key === 'Escape') {
        dismissed.current = query.from;
        setQuery(null);
      } else return false;
      return true;
    };
  });

  // Tells screen readers which entry is chosen while the cursor stays in the text.
  useEffect(() => {
    // The view exists only once the editor is mounted, which it is whenever the menu is open.
    if (!open) return;
    const { dom } = editor.view;
    dom.setAttribute('aria-activedescendant', `${id}-${index}`);
    return () => dom.removeAttribute('aria-activedescendant');
  }, [editor, open, id, index]);

  if (!open) return null;
  const caret = editor.view.coordsAtPos(query.from);
  const above = caret.bottom + MENU_HEIGHT > window.innerHeight;
  return createPortal(
    <div
      role="listbox"
      aria-label={t.doc.slashMenu}
      style={{
        left: Math.max(8, Math.min(caret.left, window.innerWidth - 248)),
        ...(above ? { bottom: window.innerHeight - caret.top + 6 } : { top: caret.bottom + 6 }),
        maxHeight: MENU_HEIGHT,
      }}
      className="fixed z-50 w-60 overflow-y-auto rounded-md border bg-raised p-1 shadow-lg"
    >
      {items.map((block, itemIndex) => (
        <div
          key={block.name}
          id={`${id}-${itemIndex}`}
          ref={(element) => {
            if (itemIndex === index) element?.scrollIntoView?.({ block: 'nearest' });
          }}
          role="option"
          tabIndex={-1}
          aria-selected={itemIndex === index}
          // Keeps focus, and with it the selection, in the editor.
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => choose(block)}
          onKeyDown={() => {}}
          className={cn(
            'flex h-9 cursor-pointer items-center gap-2.5 rounded-sm px-2.5 touch:h-11',
            itemIndex === index && 'bg-glass',
          )}
        >
          <block.icon aria-hidden className="size-4 text-muted" />
          {block.name}
        </div>
      ))}
    </div>,
    document.body,
  );
}
