import { useEffect } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { useMe } from '@/lib/queries';
import { rememberPath } from '@/lib/return-path';
import { t } from '@/strings';
import { Button } from '@/ui/button';

const notices = {
  denied: [t.login.deniedTitle, t.login.denied],
  failed: [t.login.failedTitle, t.login.failed],
  notConfigured: [t.login.notConfiguredTitle, t.login.notConfigured],
  expired: [t.login.expiredTitle, t.login.expired],
  unreachable: [t.login.unreachable, t.errors.network],
} as const;
type Notice = keyof typeof notices;

export function LoginScreen() {
  const [params] = useSearchParams();
  const me = useMe();
  const error = params.get('error');
  if (me.data) return <Navigate to="/" replace />;
  const notice =
    error === 'denied'
      ? 'denied'
      : error === 'not_configured'
        ? 'notConfigured'
        : error
          ? 'failed'
          : null;
  return <LoginPanel notice={notice} />;
}

export function LoginPanel({ notice, onRetry }: { notice: Notice | null; onRetry?: () => void }) {
  useEffect(() => {
    document.title = t.login.title;
    return () => {
      document.title = t.appName;
    };
  }, []);
  const [title, body] = notice ? notices[notice] : [];
  return (
    <main className="login grid min-h-dvh place-items-center px-5 py-10">
      <div className="login-glass w-full max-w-md px-7 py-9 sm:px-10 sm:py-12">
        <h1 className="text-2xl leading-tight font-semibold tracking-tight">{t.login.title}</h1>
        <p className="mt-2 text-muted">{t.login.body}</p>
        {notice && (
          <div role="alert" className="mt-6 rounded-md bg-warn-bg px-4 py-3 text-warn">
            <p className="font-semibold">{title}</p>
            <p className="mt-0.5">{body}</p>
          </div>
        )}
        <div className="mt-7 flex flex-col items-start gap-4">
          {notice === 'unreachable' ? (
            <Button variant="primary" className="h-11 w-full" onClick={onRetry}>
              {t.common.retry}
            </Button>
          ) : (
            <Button variant="primary" className="h-11 w-full" asChild>
              <a href="/api/auth/google/start" onClick={rememberPath}>
                <GoogleMark />
                {t.login.google}
              </a>
            </Button>
          )}
          {import.meta.env.DEV && (
            <a
              href="/api/auth/dev"
              onClick={rememberPath}
              className="text-muted underline underline-offset-4 touch:min-h-11"
            >
              {t.login.dev}
            </a>
          )}
        </div>
      </div>
    </main>
  );
}

const GoogleMark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
    <path d="M12.2 10.3v3.6h5.1c-.2 1.3-1.6 3.9-5.1 3.9a5.8 5.8 0 0 1 0-11.6c1.8 0 3 .8 3.7 1.4l2.5-2.4A9 9 0 0 0 12.2 3a9 9 0 1 0 0 18c5.2 0 8.6-3.6 8.6-8.8 0-.6 0-1-.1-1.5l-8.5-.4Z" />
  </svg>
);
