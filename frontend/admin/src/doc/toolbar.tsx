import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import {
  Bold,
  Code2,
  Italic,
  type LucideIcon,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react';
import { Toolbar as Radix } from 'radix-ui';
import { cn } from '@/lib/cn';
import { t } from '@/strings';
import { Select } from '@/ui/input';
import { type BlockCommand, LISTS, TEXT_STYLES } from './blocks';
import { LinkButton } from './link-button';

type ToggleMark = { mark: string; name: string; icon: LucideIcon; run: (editor: Editor) => void };

const MARKS: ToggleMark[] = [
  { mark: 'bold', name: t.doc.bold, icon: Bold, run: (e) => e.chain().focus().toggleBold().run() },
  {
    mark: 'italic',
    name: t.doc.italic,
    icon: Italic,
    run: (e) => e.chain().focus().toggleItalic().run(),
  },
  {
    mark: 'underline',
    name: t.doc.underline,
    icon: Underline,
    run: (e) => e.chain().focus().toggleUnderline().run(),
  },
  {
    mark: 'strike',
    name: t.doc.strike,
    icon: Strikethrough,
    run: (e) => e.chain().focus().toggleStrike().run(),
  },
  { mark: 'code', name: t.doc.code, icon: Code2, run: (e) => e.chain().focus().toggleCode().run() },
];

export const toolButton = (active: boolean) =>
  cn(
    'flex size-8 shrink-0 items-center justify-center rounded-sm hover:bg-ink/8 disabled:opacity-40 touch:size-11 [&_svg]:size-4',
    active && 'bg-glass text-accent',
  );

const Divider = () => <Radix.Separator className="mx-1 h-5 w-px shrink-0 bg-line" />;

export function Toolbar({ editor, blocks }: { editor: Editor; blocks: BlockCommand[] }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      marks: MARKS.map(({ mark }) => e.isActive(mark)),
      style: TEXT_STYLES.findIndex((style) => style.isActive?.(e)),
      lists: LISTS.map((list) => list.isActive?.(e) ?? false),
      blocks: blocks.map((block) => block.isActive?.(e) ?? false),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const blockButtons = (commands: BlockCommand[], active: boolean[]) =>
    commands.map(({ name, icon: Icon, run }, index) => (
      <Radix.Button
        key={name}
        aria-label={name}
        aria-pressed={active[index]}
        title={name}
        className={toolButton(active[index] ?? false)}
        onClick={() => run(editor)}
      >
        <Icon />
      </Radix.Button>
    ));

  return (
    <Radix.Root
      aria-label={t.doc.toolbar}
      className="flex items-center gap-0.5 overflow-x-auto px-1.5 py-1 [scrollbar-width:thin]"
    >
      <Radix.Button asChild>
        <Select
          aria-label={t.doc.textStyle}
          value={state.style}
          onChange={(event) => TEXT_STYLES[Number(event.target.value)]?.run(editor)}
          className="h-8 w-32 shrink-0 border-transparent bg-transparent px-2"
        >
          {state.style < 0 && <option value={-1}>–</option>}
          {TEXT_STYLES.map((style, index) => (
            <option key={style.name} value={index}>
              {style.name}
            </option>
          ))}
        </Select>
      </Radix.Button>
      <Divider />
      {MARKS.map(({ mark, name, icon: Icon, run }, index) => (
        <Radix.Button
          key={mark}
          aria-label={name}
          aria-pressed={state.marks[index]}
          title={name}
          className={toolButton(state.marks[index] ?? false)}
          onClick={() => run(editor)}
        >
          <Icon />
        </Radix.Button>
      ))}
      <LinkButton editor={editor} />
      <Divider />
      {blockButtons(LISTS, state.lists)}
      <Divider />
      {blockButtons(blocks, state.blocks)}
      <Divider />
      <Radix.Button
        aria-label={t.doc.undo}
        title={t.doc.undo}
        disabled={!state.canUndo}
        className={toolButton(false)}
        onClick={() => editor.chain().focus().undo().run()}
      >
        <Undo2 />
      </Radix.Button>
      <Radix.Button
        aria-label={t.doc.redo}
        title={t.doc.redo}
        disabled={!state.canRedo}
        className={toolButton(false)}
        onClick={() => editor.chain().focus().redo().run()}
      >
        <Redo2 />
      </Radix.Button>
    </Radix.Root>
  );
}
