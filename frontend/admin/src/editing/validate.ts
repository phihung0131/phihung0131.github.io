import type { z } from 'zod';
import { t } from '@/strings';

/** Error text by field path, for example `headline.vi`. */
export type FieldErrors = Record<string, string>;

const MONTH_FIELDS = ['start', 'end', 'issued', 'expires', 'date'];

function describe(issue: z.core.$ZodIssue): string {
  const field = String(issue.path[0] ?? '');
  if (field === 'body') return t.validation.document;
  if (issue.code === 'too_big')
    return issue.origin === 'array'
      ? t.validation.tooMany(Number(issue.maximum))
      : t.validation.tooLong(Number(issue.maximum));
  if (MONTH_FIELDS.includes(field)) return t.validation.yearMonth;
  if (field === 'url' || field.endsWith('Url')) return t.validation.url;
  if (field === 'slug') return t.validation.slug;
  if (field.startsWith('accent')) return t.validation.colour;
  if (issue.code === 'too_small') return t.validation.required;
  if (field === 'value') return t.validation.contact;
  return t.validation.other;
}

export function validate(schema: z.ZodType, data: unknown): FieldErrors {
  const result = schema.safeParse(data);
  if (result.success) return {};
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) errors[issue.path.join('.')] ??= describe(issue);
  return errors;
}
