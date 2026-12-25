import type { PublishStatus } from '@portfolio/contract';
import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { t } from '@/strings';

/** Shape as well as colour tells the states apart. */
const dots: Record<PublishStatus, string> = {
  draft: 'border border-edge',
  modified: 'border border-muted bg-linear-to-r from-muted from-50% to-transparent to-50%',
  published: 'bg-muted',
};

export const StatusDot = ({ status }: { status: PublishStatus }) => (
  <span aria-hidden className={cn('inline-block size-2.5 shrink-0 rounded-full', dots[status])} />
);

export const Status = ({ status }: { status: PublishStatus }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap text-muted">
    <StatusDot status={status} />
    {t.status[status]}
  </span>
);

export const WarnTag = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex items-center gap-1.5 rounded-sm bg-warn-bg px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-warn">
    <TriangleAlert aria-hidden className="size-3.5" />
    {children}
  </span>
);
