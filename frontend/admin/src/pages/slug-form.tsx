import { type PageRecord, slugSchema } from '@portfolio/contract';
import { useState } from 'react';
import { toast } from 'sonner';
import { fieldId } from '@/editing/focus';
import { useFieldError } from '@/fields/context';
import { FieldNote } from '@/fields/field';
import { api } from '@/lib/api';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import type { PageEditorState } from './page-editor';

/** The address is changed on its own and at once, because it is not part of the draft. */
export function SlugForm({ editor, page }: { editor: PageEditorState; page: PageRecord }) {
  const [slug, setSlug] = useState(page.slug);
  const taken = useFieldError('slug');
  const valid = slugSchema.safeParse(slug).success;
  const id = fieldId('slug');

  const submit = () =>
    editor.run(async () => {
      editor.accept(await api.pages.setSlug(page.id, slug, editor.version));
      toast.success(t.pages.slugSaved);
    });

  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="flex gap-2">
        <Input
          id={id}
          aria-label={t.pages.fields.slug}
          aria-invalid={!valid || taken !== undefined}
          aria-describedby={`${id}-note`}
          spellCheck={false}
          maxLength={100}
          value={slug}
          onChange={(event) => setSlug(event.target.value)}
        />
        <Button type="submit" disabled={!valid || slug === page.slug || editor.busy}>
          {t.pages.slugSave}
        </Button>
      </div>
      <FieldNote
        id={`${id}-note`}
        error={valid ? taken : t.validation.slug}
        hint={page.status === 'draft' ? t.fields.slugHint : t.pages.slugWarning}
      />
    </form>
  );
}
