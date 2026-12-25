import { type ReactNode, useId } from 'react';
import { cn } from '@/lib/cn';

/** A label tied to one control outside of an editor form. */
export function Labeled({
  label,
  inline,
  className,
  children,
}: {
  label: string;
  inline?: boolean;
  className?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={cn('flex', inline ? 'items-center gap-2' : 'flex-col gap-1.5', className)}>
      <label htmlFor={id} className={inline ? '' : 'font-medium'}>
        {label}
      </label>
      {children(id)}
    </div>
  );
}
