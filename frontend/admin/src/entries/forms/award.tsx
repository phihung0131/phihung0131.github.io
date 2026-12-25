import { FieldGroup } from '@/fields/field';
import { LocalizedField } from '@/fields/localized';
import { MediaField } from '@/fields/media';
import { MonthField } from '@/fields/simple';
import { t } from '@/strings';
import type { FormProps } from '.';

export function AwardForm({ editor: { bind } }: FormProps<'award'>) {
  return (
    <FieldGroup title={t.fields.groups.main}>
      <LocalizedField {...bind('name')} />
      <LocalizedField {...bind('issuer')} />
      <div className="max-w-sm">
        <MonthField {...bind('date')} />
      </div>
      <LocalizedField multiline hint={t.fields.longTextHint} {...bind('description')} />
      <MediaField {...bind('imageId')} />
    </FieldGroup>
  );
}
