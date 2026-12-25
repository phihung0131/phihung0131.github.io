import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

const button = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-colors disabled:opacity-50 aria-disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-accent text-on-accent hover:bg-accent/90',
        outline: 'border border-edge/60 bg-raised hover:bg-ink/6',
        ghost: 'hover:bg-ink/8',
        danger: 'bg-danger text-raised hover:bg-danger/90',
      },
      size: {
        md: 'h-9 px-3.5 touch:h-11',
        sm: 'h-8 px-2.5 text-[0.8125rem] touch:h-11',
        icon: 'size-9 touch:size-11',
      },
    },
    defaultVariants: { variant: 'outline', size: 'md' },
  },
);

type Props = ComponentProps<'button'> & VariantProps<typeof button> & { asChild?: boolean };

export function Button({ variant, size, asChild, className, ...props }: Props) {
  const Component = asChild ? Slot.Root : 'button';
  return (
    <Component type="button" className={cn(button({ variant, size }), className)} {...props} />
  );
}

type IconButtonProps = Omit<Props, 'size' | 'aria-label'> & { label: string };

/** An icon on its own always has a name for screen readers and a tooltip for everyone else. */
export function IconButton({ label, variant = 'ghost', ...props }: IconButtonProps) {
  return <Button size="icon" variant={variant} aria-label={label} title={label} {...props} />;
}
