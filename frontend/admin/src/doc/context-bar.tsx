import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import { Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { Input, Select } from '@/ui/input';
import { Labeled } from '@/ui/labeled';
import { type CalloutTone, CODE_LANGUAGES } from './extensions';

/** Settings of the block that holds the cursor: image, code, callout or table. */
export function ContextBar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      image: e.isActive('image') ? e.getAttributes('image') : null,
      code: e.isActive('codeBlock') ? e.getAttributes('codeBlock') : null,
      callout: e.isActive('callout') ? e.getAttributes('callout') : null,
      table: e.isActive('table'),
    }),
  });

  const { code, callout } = state;
  if (state.image) return <ImageBar editor={editor} attrs={state.image} />;
  if (code)
    return (
      <Bar>
        <Labeled inline label={t.doc.language}>
          {(id) => (
            <Select
              id={id}
              className="h-8 w-44"
              value={code.language ?? ''}
              onChange={(event) =>
                editor.commands.updateAttributes('codeBlock', {
                  language: event.target.value || null,
                })
              }
            >
              <option value="">{t.doc.plainText}</option>
              {CODE_LANGUAGES.map((language) => (
                <option key={language}>{language}</option>
              ))}
            </Select>
          )}
        </Labeled>
      </Bar>
    );
  if (state.table) return <TableBar editor={editor} />;
  if (callout)
    return (
      <Bar>
        <Labeled inline label={t.doc.tone}>
          {(id) => (
            <Select
              id={id}
              className="h-8 w-36"
              value={callout.tone}
              onChange={(event) => editor.commands.toggleCallout(event.target.value as CalloutTone)}
            >
              {Object.entries(t.doc.tones).map(([tone, name]) => (
                <option key={tone} value={tone}>
                  {name}
                </option>
              ))}
            </Select>
          )}
        </Labeled>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => editor.chain().focus().lift('callout').run()}
        >
          {t.doc.removeCallout}
        </Button>
      </Bar>
    );
  return null;
}

const Bar = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t bg-ink/4 px-3 py-1.5 text-[0.8125rem]">
    {children}
  </div>
);

function ImageBar({ editor, attrs }: { editor: Editor; attrs: Record<string, unknown> }) {
  const input = (name: 'alt' | 'caption', placeholder?: string) => (
    <Labeled label={t.doc[name]} className="min-w-48 flex-1 gap-1">
      {(id) => (
        <Input
          id={id}
          maxLength={300}
          placeholder={placeholder}
          value={String(attrs[name] ?? '')}
          onChange={(event) =>
            editor.commands.updateAttributes('image', { [name]: event.target.value })
          }
        />
      )}
    </Labeled>
  );
  return (
    <Bar>
      {input('alt', t.doc.altHint)}
      {input('caption')}
      <Button
        size="sm"
        variant="ghost"
        className="self-end text-danger"
        onClick={() => editor.chain().focus().deleteSelection().run()}
      >
        <Trash2 />
        {t.doc.deleteImage}
      </Button>
    </Bar>
  );
}

function TableBar({ editor }: { editor: Editor }) {
  const chain = () => editor.chain().focus();
  const actions: [string, () => void][] = [
    [t.doc.rowAfter, () => chain().addRowAfter().run()],
    [t.doc.columnAfter, () => chain().addColumnAfter().run()],
    [t.doc.rowDelete, () => chain().deleteRow().run()],
    [t.doc.columnDelete, () => chain().deleteColumn().run()],
    [t.doc.headerRow, () => chain().toggleHeaderRow().run()],
    [t.doc.tableDelete, () => chain().deleteTable().run()],
  ];
  return (
    <Bar>
      {actions.map(([name, run]) => (
        <Button key={name} size="sm" variant="ghost" className="-mx-1.5" onClick={run}>
          {name}
        </Button>
      ))}
    </Bar>
  );
}
