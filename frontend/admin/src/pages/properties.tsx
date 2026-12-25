import type { PageRecord, PageSummary } from '@portfolio/contract';
import { FieldGroup, FieldRow } from '@/fields/field';
import { LocalizedField } from '@/fields/localized';
import { MediaField } from '@/fields/media';
import { TextField } from '@/fields/simple';
import { TagsField } from '@/fields/tags';
import { t } from '@/strings';
import type { PageEditorState } from './page-editor';
import { SlugForm } from './slug-form';
import { VisibilityPanel } from './visibility';

export function PageProperties({
  editor,
  page,
  pages,
}: {
  editor: PageEditorState;
  page: PageRecord;
  pages: PageSummary[];
}) {
  const { bind } = editor;
  return (
    <>
      <FieldGroup title={t.pages.fields.visibility ?? ''}>
        <VisibilityPanel editor={editor} page={page} pages={pages} />
      </FieldGroup>
      <FieldGroup title={t.pages.fields.slug ?? ''}>
        <SlugForm key={page.slug} editor={editor} page={page} />
      </FieldGroup>
      <FieldGroup title={t.fields.groups.details}>
        <LocalizedField multiline {...bind('excerpt')} />
        <FieldRow>
          <TagsField {...bind('tags')} />
          <TextField {...bind('icon')} hint={t.pages.iconHint} />
        </FieldRow>
        <MediaField {...bind('coverId')} />
      </FieldGroup>
    </>
  );
}
