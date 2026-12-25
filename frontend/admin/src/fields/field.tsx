import type { ReactNode } from 'react';
import { fieldId } from '@/editing/focus';
import { t } from '@/strings';
import { SectionTitle } from '@/ui/layout';
import { useFieldError, useFields } from './context';

type ControlProps = {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
};

/** Label, hint and error around one control. The control receives the ids that tie them together. */
export function Field({
  name,
  hint,
  children,
}: {
  name: string;
  hint?: string;
  children: (props: ControlProps) => ReactNode;
}) {
  const { required } = useFields();
  const error = useFieldError(name);
  const id = fieldId(name);
  const note = error ?? hint;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <FieldLabel name={name} htmlFor={id} required={required.includes(name)} />
      {children({
        id,
        'aria-invalid': error !== undefined,
        'aria-describedby': note ? `${id}-note` : undefined,
      })}
      <FieldNote id={`${id}-note`} error={error} hint={hint} />
    </div>
  );
}

export function FieldLabel({
  name,
  htmlFor,
  id,
  required,
}: {
  name: string;
  htmlFor?: string;
  id?: string;
  required?: boolean;
}) {
  const { labels } = useFields();
  const Tag = htmlFor ? 'label' : 'span';
  return (
    <Tag {...(htmlFor ? { htmlFor } : {})} id={id} className="font-medium">
      {labels[name]}
      {required && (
        <span className="text-muted" title={t.common.required}>
          {' '}
          *<span className="sr-only"> {t.common.required}</span>
        </span>
      )}
    </Tag>
  );
}

export function FieldNote({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (!error && !hint) return null;
  return (
    <p id={id} className={error ? 'text-[0.8125rem] text-danger' : 'text-[0.8125rem] text-muted'}>
      {error ?? hint}
    </p>
  );
}

/** A titled part of a form. The title sits beside the fields when there is room. */
export function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t py-6 first:border-t-0 first:pt-0">
      <SectionTitle>{title}</SectionTitle>
      <div className="flex flex-col gap-5">{children}</div>
    </section>
  );
}

export const FieldRow = ({ children }: { children: ReactNode }) => (
  <div className="grid gap-5 @3xl:grid-cols-2">{children}</div>
);
