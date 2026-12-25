import { FieldGroup } from '@/fields/field';
import { LocalizedField } from '@/fields/localized';
import { MediaField } from '@/fields/media';
import { PeriodFields, UrlField } from '@/fields/simple';
import { TagsField } from '@/fields/tags';
import { t } from '@/strings';
import type { FormProps } from '.';

export function ExperienceForm({ editor: { bind } }: FormProps<'experience'>) {
  return (
    <>
      <FieldGroup title={t.fields.groups.main}>
        <LocalizedField {...bind('role')} />
        <LocalizedField {...bind('organization')} />
        <LocalizedField multiline hint={t.fields.longTextHint} {...bind('description')} />
        <TagsField {...bind('tags')} />
      </FieldGroup>
      <FieldGroup title={t.fields.groups.time}>
        <PeriodFields start={bind('start')} end={bind('end')} current={bind('current')} />
      </FieldGroup>
      <FieldGroup title={t.fields.groups.details}>
        <LocalizedField {...bind('employmentType')} />
        <LocalizedField {...bind('location')} />
        <UrlField {...bind('url')} />
        <MediaField {...bind('logoId')} />
      </FieldGroup>
    </>
  );
}
