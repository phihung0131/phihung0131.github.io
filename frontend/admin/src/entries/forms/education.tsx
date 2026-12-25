import { FieldGroup } from '@/fields/field';
import { LocalizedField } from '@/fields/localized';
import { MediaField } from '@/fields/media';
import { PeriodFields, UrlField } from '@/fields/simple';
import { t } from '@/strings';
import type { FormProps } from '.';

export function EducationForm({ editor: { bind } }: FormProps<'education'>) {
  return (
    <>
      <FieldGroup title={t.fields.groups.main}>
        <LocalizedField {...bind('school')} />
        <LocalizedField {...bind('degree')} />
        <LocalizedField {...bind('field')} />
        <LocalizedField {...bind('grade')} />
        <LocalizedField multiline hint={t.fields.longTextHint} {...bind('description')} />
      </FieldGroup>
      <FieldGroup title={t.fields.groups.time}>
        <PeriodFields start={bind('start')} end={bind('end')} current={bind('current')} />
      </FieldGroup>
      <FieldGroup title={t.fields.groups.details}>
        <UrlField {...bind('url')} />
        <MediaField {...bind('logoId')} />
      </FieldGroup>
    </>
  );
}
