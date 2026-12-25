import { FieldGroup } from '@/fields/field';
import { LocalizedField } from '@/fields/localized';
import { MediaField } from '@/fields/media';
import { ToggleField } from '@/fields/simple';
import { t } from '@/strings';
import type { FormProps } from '.';

export function ProfileForm({ editor: { bind, data } }: FormProps<'profile'>) {
  return (
    <>
      <FieldGroup title={t.fields.groups.main}>
        <LocalizedField {...bind('fullName')} />
        <LocalizedField {...bind('headline')} />
        <LocalizedField {...bind('location')} />
        <MediaField {...bind('portraitId')} />
        <LocalizedField multiline hint={t.fields.longTextHint} {...bind('summary')} />
        <LocalizedField multiline hint={t.fields.longTextHint} {...bind('goals')} />
      </FieldGroup>
      <FieldGroup title={t.fields.groups.availability}>
        <ToggleField {...bind('openToWork')} />
        {data.openToWork && <LocalizedField {...bind('openToWorkNote')} />}
      </FieldGroup>
    </>
  );
}
