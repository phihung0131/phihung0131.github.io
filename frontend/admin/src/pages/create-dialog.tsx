import { EMPTY_DOC, type PageData, type PageSummary, slugSchema } from '@portfolio/contract';
import { useMutation } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { displayText } from '@/lib/format';
import { useStorePage } from '@/lib/queries';
import { toSlug } from '@/lib/slug';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { Dialog } from '@/ui/dialog';
import { Input } from '@/ui/input';
import { Labeled } from '@/ui/labeled';

const emptyPage: PageData = {
  title: { vi: '', en: '' },
  excerpt: { vi: '', en: '' },
  body: { vi: EMPTY_DOC, en: EMPTY_DOC },
  icon: '',
  tags: [],
  coverId: null,
};

export function CreatePageDialog({
  parent,
  onClose,
}: {
  parent: PageSummary | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const store = useStorePage();
  const [title, setTitle] = useState(emptyPage.title);
  const [typedSlug, setTypedSlug] = useState<string | null>(null);
  // Until it is typed by hand the address follows the title.
  const slug = typedSlug ?? toSlug(title.vi || title.en);

  const create = useMutation({
    mutationFn: () =>
      api.pages.create({ parentId: parent?.id ?? null, slug, data: { ...emptyPage, title } }),
    onSuccess: (page) => {
      store(page);
      toast.success(t.pages.created);
      onClose();
      navigate(`/pages/${page.id}`);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };
  const slugValid = slugSchema.safeParse(slug).success;

  return (
    <Dialog
      open
      onClose={onClose}
      title={t.pages.createTitle(parent && displayText(parent.title))}
      footer={
        <>
          <Button onClick={onClose}>{t.common.cancel}</Button>
          <Button
            type="submit"
            form="create-page"
            variant="primary"
            disabled={!slugValid || create.isPending}
          >
            {t.pages.create}
          </Button>
        </>
      }
    >
      <form id="create-page" onSubmit={submit} className="flex flex-col gap-4">
        <Labeled label={t.pages.titleVi}>
          {(id) => (
            <Input
              id={id}
              maxLength={200}
              value={title.vi}
              onChange={(event) => setTitle({ ...title, vi: event.target.value })}
            />
          )}
        </Labeled>
        <Labeled label={t.pages.titleEn}>
          {(id) => (
            <Input
              id={id}
              lang="en"
              maxLength={200}
              value={title.en}
              onChange={(event) => setTitle({ ...title, en: event.target.value })}
            />
          )}
        </Labeled>
        <Labeled label={t.pages.fields.slug ?? ''}>
          {(id) => (
            <>
              <Input
                id={id}
                spellCheck={false}
                maxLength={100}
                value={slug}
                aria-invalid={slug !== '' && !slugValid}
                aria-describedby="create-slug-hint"
                onChange={(event) => setTypedSlug(event.target.value)}
              />
              <span id="create-slug-hint" className="text-[0.8125rem] text-muted">
                {t.fields.slugHint}
              </span>
            </>
          )}
        </Labeled>
        {create.error && (
          <p role="alert" className="text-danger">
            {errorMessage(create.error)}
          </p>
        )}
      </form>
    </Dialog>
  );
}
