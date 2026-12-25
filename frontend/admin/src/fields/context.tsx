import type { Locale } from '@portfolio/contract';
import { createContext, use } from 'react';
import type { FieldErrors } from '@/editing/validate';

type FieldContextValue = {
  labels: Record<string, string>;
  required: readonly string[];
  errors: FieldErrors;
  /** `field.locale` of every translation that blocks publishing. */
  missing: ReadonlySet<string>;
  staleLocale: Locale | null;
  /** The language shown when there is no room for two columns. */
  locale: Locale;
};

const FieldContext = createContext<FieldContextValue | null>(null);
export const FieldProvider = FieldContext.Provider;

export function useFields() {
  const value = use(FieldContext);
  if (!value) throw new Error('Fields must be inside a FieldProvider');
  return value;
}

/** Error of a field or of any of its parts, such as one tag in a list. */
export function useFieldError(name: string): string | undefined {
  const { errors } = useFields();
  const key = Object.keys(errors).find((path) => path === name || path.startsWith(`${name}.`));
  return key && errors[key];
}

export type FieldProps<T> = { name: string; value: T; onChange: (value: T) => void };
