import { FieldGroup, FieldRow } from '@/fields/field';
import { LocalizedField } from '@/fields/localized';
import { GalleryField, MediaField } from '@/fields/media';
import { PeriodFields, TextField, ToggleField, UrlField } from '@/fields/simple';
import { TagsField } from '@/fields/tags';
import { toSlug } from '@/lib/slug';
import { t } from '@/strings';
import type { FormProps } from '.';

export function ProjectForm({ editor: { bind, data, set, record } }: FormProps<'project'>) {
  const name = bind('name');
  return (
    <>
      <FieldGroup title={t.fields.groups.main}>
        <LocalizedField
          {...name}
          onChange={(next) => {
            name.onChange(next);
            // Until the first save the address follows the name, unless it was typed by hand.
            if (!record && data.slug === toSlug(data.name.vi || data.name.en))
              set('slug', toSlug(next.vi || next.en));
          }}
        />
        <TextField {...bind('slug')} hint={t.fields.slugHint} />
        <LocalizedField multiline hint={t.fields.longTextHint} {...bind('summary')} />
        <LocalizedField multiline hint={t.fields.longTextHint} {...bind('problem')} />
        <LocalizedField multiline hint={t.fields.longTextHint} {...bind('role')} />
        <LocalizedField multiline hint={t.fields.longTextHint} {...bind('result')} />
        <TagsField {...bind('tags')} />
        <ToggleField {...bind('featured')} />
      </FieldGroup>
      <FieldGroup title={t.fields.groups.time}>
        <PeriodFields start={bind('start')} end={bind('end')} current={bind('current')} />
      </FieldGroup>
      <FieldGroup title={t.fields.groups.links}>
        <FieldRow>
          <UrlField {...bind('repoUrl')} />
          <UrlField {...bind('demoUrl')} />
        </FieldRow>
      </FieldGroup>
      <FieldGroup title={t.fields.groups.media}>
        <MediaField {...bind('coverId')} />
        <GalleryField {...bind('galleryIds')} />
      </FieldGroup>
    </>
  );
}
