import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { setSessionLostHandler } from '@/lib/api';
import { keys, useMe } from '@/lib/queries';
import { openRecovery } from '@/lib/recovery';
import { takeReturnPath } from '@/lib/return-path';
import { Loading } from '@/ui/state';
import { LoginPanel } from './login';

/**
 * Shows the app only with a session. When the session ends, the login takes the place of the
 * app at the same address; editors store their unsaved text as they close.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const me = useMe();
  const client = useQueryClient();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [expired, setExpired] = useState(false);
  const signedIn = Boolean(me.data);

  useEffect(() => {
    setSessionLostHandler(() => {
      setExpired(true);
      client.setQueryData(keys.me, null);
    });
  }, [client]);

  useEffect(() => {
    if (!signedIn) return;
    setExpired(false);
    openRecovery();
    const path = pathname === '/' ? takeReturnPath() : null;
    if (path) navigate(path, { replace: true });
  }, [signedIn, pathname, navigate]);

  if (me.data) return children;
  if (me.isPending)
    return (
      <div className="p-6">
        <Loading />
      </div>
    );
  return (
    <LoginPanel
      notice={me.isError ? 'unreachable' : expired ? 'expired' : null}
      onRetry={() => me.refetch()}
    />
  );
}
