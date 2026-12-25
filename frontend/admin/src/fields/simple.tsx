import { fieldId } from '@/editing/focus';
import { t } from '@/strings';
import { Input, Select } from '@/ui/input';
import { Switch } from '@/ui/switch';
import { type FieldProps, useFieldError } from './context';
import { Field, FieldLabel } from './field';

export const TextField = ({
  name,
  value,
  onChange,
  hint,
  type = 'text',
}: FieldProps<string> & { hint?: string; type?: 'text' | 'email' | 'tel' | 'url' }) => (
  <Field name={name} hint={hint}>
    {(props) => (
      <Input {...props} type={type} value={value} onChange={(e) => onChange(e.target.value)} />
    )}
  </Field>
);

/** An empty address is stored as null. */
export const UrlField = ({ name, value, onChange }: FieldProps<string | null>) => (
  <TextField
    name={name}
    type="url"
    hint={t.fields.urlHint}
    value={value ?? ''}
    onChange={(next) => onChange(next.trim() || null)}
  />
);

export function SelectField<T extends string>({
  name,
  value,
  onChange,
  options,
}: FieldProps<T> & { options: Record<T, string> }) {
  return (
    <Field name={name}>
      {(props) => (
        <Select {...props} value={value} onChange={(e) => onChange(e.target.value as T)}>
          {Object.entries<string>(options).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

export const ToggleField = ({ name, value, onChange }: FieldProps<boolean>) => (
  <div className="flex min-h-9 items-center gap-3 touch:min-h-11">
    <Switch id={fieldId(name)} checked={value} onCheckedChange={onChange} />
    <FieldLabel name={name} htmlFor={fieldId(name)} />
  </div>
);

const MONTHS = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, '0'));

/**
 * Month and year. A half-filled value such as `2024-` is kept as typed, and fails validation
 * on save, so it is never dropped silently.
 */
export function MonthField({ name, value, onChange }: FieldProps<string | null>) {
  const [year = '', month = ''] = (value ?? '').split('-');
  const invalid = useFieldError(name) !== undefined;
  const update = (nextYear: string, nextMonth: string) =>
    onChange(nextYear || nextMonth ? `${nextYear}-${nextMonth}` : null);
  return (
    <Field name={name}>
      {(props) => (
        <div className="flex gap-2">
          <Select
            {...props}
            value={month}
            aria-label={t.fields.month}
            onChange={(e) => update(year, e.target.value)}
          >
            <option value="">{t.fields.month}</option>
            {MONTHS.map((option) => (
              <option key={option} value={option}>
                {t.fields.monthOption(Number(option))}
              </option>
            ))}
          </Select>
          <Input
            inputMode="numeric"
            maxLength={4}
            placeholder={t.fields.year}
            aria-label={t.fields.year}
            aria-invalid={invalid}
            className="w-24"
            value={year}
            onChange={(e) => update(e.target.value.replace(/\D/g, ''), month)}
          />
        </div>
      )}
    </Field>
  );
}

type PeriodProps = {
  start: FieldProps<string | null>;
  end: FieldProps<string | null>;
  current: FieldProps<boolean>;
};

export const PeriodFields = ({ start, end, current }: PeriodProps) => (
  <>
    <div className="grid gap-5 @lg:grid-cols-2">
      <MonthField {...start} />
      {!current.value && <MonthField {...end} />}
    </div>
    <ToggleField
      {...current}
      onChange={(isCurrent) => {
        current.onChange(isCurrent);
        if (isCurrent) end.onChange(null);
      }}
    />
  </>
);
