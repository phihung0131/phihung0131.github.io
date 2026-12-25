import type { FieldProps } from '@/fields/context';
import { Field } from '@/fields/field';
import { contrast } from '@/lib/contrast';
import { t } from '@/strings';
import { Input } from '@/ui/input';

const isColour = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

/** A colour with a sample on the background it will be used on, and its measured contrast. */
export function ColourField({
  name,
  value,
  onChange,
  background,
}: FieldProps<string> & { background: string }) {
  const ratio = isColour(value) ? contrast(value, background) : null;
  const shown = ratio?.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) ?? '';
  const hint =
    ratio === null
      ? undefined
      : ratio < 4.5
        ? t.fields.contrastLow(shown)
        : t.fields.contrast(shown);
  return (
    <Field name={name} hint={hint}>
      {(props) => (
        <div className="flex gap-2">
          <input
            type="color"
            aria-hidden
            tabIndex={-1}
            value={isColour(value) ? value : '#000000'}
            onChange={(event) => onChange(event.target.value)}
            className="h-9 w-12 shrink-0 rounded-md border border-edge bg-raised p-1 touch:h-11"
          />
          <Input
            {...props}
            spellCheck={false}
            maxLength={7}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="w-28"
          />
          <span
            className="flex flex-1 items-center rounded-md border px-3 font-medium"
            style={{ background, color: isColour(value) ? value : undefined }}
          >
            {t.fields.accentSample}
          </span>
        </div>
      )}
    </Field>
  );
}
