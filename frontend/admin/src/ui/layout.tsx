import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Every screen starts at the same left edge and has the same width. */
export const COLUMN = 'w-full max-w-5xl px-4 sm:px-8';

export const ScreenTitle = ({ children }: { children: ReactNode }) => (
  <h1 className="max-w-full truncate text-xl leading-tight font-semibold">{children}</h1>
);

/** A screen with its name on top and, beside it, what can be done there. */
export const Screen = ({
  title,
  actions,
  children,
}: {
  title?: string;
  actions?: ReactNode;
  children: ReactNode;
}) => (
  <>
    {title && (
      <header className="border-b">
        <div
          className={cn(COLUMN, 'flex min-h-16 flex-wrap items-center justify-between gap-4 py-2')}
        >
          <ScreenTitle>{title}</ScreenTitle>
          {actions}
        </div>
      </header>
    )}
    <div className={cn(COLUMN, 'py-6')}>{children}</div>
  </>
);

export const SectionTitle = ({ children }: { children: ReactNode }) => (
  <h2 className="mb-3 text-base font-semibold">{children}</h2>
);

export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <SectionTitle>{title}</SectionTitle>
    {children}
  </section>
);
