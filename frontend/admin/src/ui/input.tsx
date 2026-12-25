import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

const control =
  'w-full rounded-md border border-edge bg-raised px-3 text-ink placeholder:text-muted focus-visible:border-accent focus-visible:outline-1 focus-visible:outline-offset-0 aria-invalid:border-danger touch:text-base';

export const Input = ({ className, ...props }: ComponentProps<'input'>) => (
  <input className={cn(control, 'h-9 touch:h-11', className)} {...props} />
);

export const Select = ({ className, ...props }: ComponentProps<'select'>) => (
  <select className={cn(control, 'h-9 pr-8 touch:h-11', className)} {...props} />
);
