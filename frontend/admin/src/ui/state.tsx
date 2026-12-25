import type { ReactNode } from 'react';
import { errorMessage } from '@/lib/errors';
import { t } from '@/strings';
import { Button } from './button';

export function Empty({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3">
      <h2 className="text-base font-semibold">{title}</h2>
      {body && <p className="max-w-prose text-muted">{body}</p>}
      {children}
    </div>
  );
}

type QueryLike<T> = {
  data: T | undefined;
  error: Error | null;
  refetch: () => unknown;
};

/** Shows the loading and error states of a query, and its data once there is some. */
export function Loaded<T>({
  query,
  children,
}: {
  query: QueryLike<T>;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) return children(query.data);
  if (query.error)
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p>{errorMessage(query.error)}</p>
        <Button onClick={() => query.refetch()}>{t.common.retry}</Button>
      </div>
    );
  return <Loading />;
}

export const Loading = () => (
  <p role="status" className="text-muted">
    {t.common.loading}
  </p>
);
