import { FieldGroup } from '@/fields/field';
import { LocalizedField } from '@/fields/localized';
import { LogoField } from '@/fields/logo';
import { PeriodFields } from '@/fields/simple';
import { t } from '@/strings';
import type { FormProps } from '.';

export function ActivityForm({ editor: { bind } }: FormProps<'activity'>) {
  return (
    <>
      <FieldGroup title={t.fields.groups.main}>
        <LocalizedField {...bind('role')} />
        <LocalizedField {...bind('organization')} />
        <LocalizedField multiline hint={t.fields.longTextHint} {...bind('description')} />
        <LogoField {...bind('logoId')} />
      </FieldGroup>
      <FieldGroup title={t.fields.groups.time}>
        <PeriodFields start={bind('start')} end={bind('end')} current={bind('current')} />
      </FieldGroup>
    </>
  );
}
