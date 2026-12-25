import { FieldGroup, FieldNote, FieldRow } from '@/fields/field';
import { LocalizedField } from '@/fields/localized';
import { MediaField } from '@/fields/media';
import { TextField } from '@/fields/simple';
import { SITE_PAPER } from '@/lib/contrast';
import { t } from '@/strings';
import { SortableList } from '@/ui/sortable';
import { Switch } from '@/ui/switch';
import type { FormProps } from '.';
import { ColourField } from './colour';

export function SettingsForm({ editor: { bind, data, set } }: FormProps<'settings'>) {
  return (
    <>
      <FieldGroup title={t.fields.groups.main}>
        <LocalizedField {...bind('siteTitle')} />
        <LocalizedField multiline {...bind('siteDescription')} />
      </FieldGroup>
      <FieldGroup title={t.fields.groups.look}>
        <FieldRow>
          <ColourField {...bind('accentLight')} background={SITE_PAPER.light} />
          <ColourField {...bind('accentDark')} background={SITE_PAPER.dark} />
        </FieldRow>
        <FieldRow>
          <TextField {...bind('logoText')} />
          <MediaField {...bind('socialImageId')} />
        </FieldRow>
      </FieldGroup>
      <FieldGroup title={t.fields.groups.order}>
        <FieldNote id="sections-hint" hint={t.fields.sectionsHint} />
        <SortableList
          items={data.sections}
          id={(section) => section.key}
          name={(section) => t.sections[section.key]}
          onReorder={(sections) => set('sections', sections)}
        >
          {({ key, visible }) => (
            <div className="flex min-h-11 flex-1 items-center justify-between gap-3 pr-3">
              <span className={visible ? '' : 'text-muted line-through'}>{t.sections[key]}</span>
              <Switch
                checked={visible}
                aria-label={t.fields.visible(t.sections[key])}
                onCheckedChange={(next) =>
                  set(
                    'sections',
                    data.sections.map((item) =>
                      item.key === key ? { ...item, visible: next } : item,
                    ),
                  )
                }
              />
            </div>
          )}
        </SortableList>
      </FieldGroup>
    </>
  );
}
