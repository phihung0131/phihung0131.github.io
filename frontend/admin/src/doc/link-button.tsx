import { linkHrefSchema } from '@portfolio/contract';
import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import { Link } from 'lucide-react';
import { Popover, Toolbar } from 'radix-ui';
import { useState } from 'react';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Labeled } from '@/ui/labeled';
import { toolButton } from './toolbar';

/** Adds https:// to a bare address such as example.com/page. */
const complete = (value: string) =>
  /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;

export function LinkButton({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false);
  const [href, setHref] = useState('');
  const [invalid, setInvalid] = useState(false);
  const active = useEditorState({ editor, selector: ({ editor: e }) => e.isActive('link') });

  const toggle = (next: boolean) => {
    if (next) setHref(String(editor.getAttributes('link').href ?? ''));
    setInvalid(false);
    setOpen(next);
  };
  const apply = () => {
    const result = linkHrefSchema.safeParse(complete(href.trim()));
    if (!result.success) return setInvalid(true);
    setOpen(false);
    const chain = editor.chain().focus().extendMarkRange('link');
    // Without a selection there is no text to turn into a link, so the address itself is used.
    if (editor.state.selection.empty && !active)
      chain
        .insertContent({
          type: 'text',
          text: href.trim(),
          marks: [{ type: 'link', attrs: { href: result.data } }],
        })
        .run();
    else chain.setLink({ href: result.data }).run();
  };

  return (
    <Popover.Root open={open} onOpenChange={toggle}>
      <Popover.Trigger asChild>
        <Toolbar.Button
          aria-label={t.doc.link}
          aria-pressed={active}
          title={t.doc.link}
          className={toolButton(active)}
        >
          <Link />
        </Toolbar.Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          collisionPadding={8}
          onCloseAutoFocus={(event) => event.preventDefault()}
          className="z-50 w-80 max-w-[calc(100vw-1rem)] rounded-md border bg-raised p-3 shadow-lg outline-none"
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              apply();
            }}
          >
            <Labeled label={t.doc.linkUrl}>
              {(id) => (
                <Input
                  id={id}
                  value={href}
                  placeholder="https://"
                  aria-invalid={invalid}
                  onChange={(event) => setHref(event.target.value)}
                />
              )}
            </Labeled>
            {invalid && (
              <p role="alert" className="mt-1.5 text-[0.8125rem] text-danger">
                {t.doc.linkInvalid}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <Button type="submit" size="sm" variant="primary">
                {t.doc.linkApply}
              </Button>
              {active && (
                <Button
                  size="sm"
                  onClick={() => {
                    editor.chain().focus().extendMarkRange('link').unsetLink().run();
                    setOpen(false);
                  }}
                >
                  {t.doc.linkRemove}
                </Button>
              )}
            </div>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
