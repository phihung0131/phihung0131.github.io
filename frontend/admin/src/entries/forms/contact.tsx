import { FieldGroup } from '@/fields/field';
import { LocalizedField } from '@/fields/localized';
import { SelectField, TextField } from '@/fields/simple';
import { t } from '@/strings';
import type { FormProps } from '.';

export function ContactForm({ editor: { bind, data } }: FormProps<'contact'>) {
  const { type } = data;
  const isPhone = type === 'phone' || type === 'zalo';
  const hints = t.fields.contactHint;
  return (
    <FieldGroup title={t.fields.groups.main}>
      <SelectField {...bind('type')} options={t.contactTypes} />
      <TextField
        {...bind('value')}
        type={type === 'email' ? 'email' : isPhone ? 'tel' : 'url'}
        hint={type === 'email' || isPhone ? hints[type] : hints.url}
      />
      <LocalizedField {...bind('label')} />
    </FieldGroup>
  );
}
