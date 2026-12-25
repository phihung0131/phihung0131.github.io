import { FieldGroup } from '@/fields/field';
import { LocalizedField } from '@/fields/localized';
import { TagsField } from '@/fields/tags';
import { t } from '@/strings';
import type { FormProps } from '.';

export function SkillGroupForm({ editor: { bind } }: FormProps<'skillGroup'>) {
  return (
    <FieldGroup title={t.fields.groups.main}>
      <LocalizedField {...bind('name')} />
      <TagsField {...bind('skills')} />
    </FieldGroup>
  );
}
