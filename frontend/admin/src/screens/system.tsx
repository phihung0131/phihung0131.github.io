import type { SessionRecord } from '@portfolio/contract';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { download } from '@/lib/download';
import { toastError } from '@/lib/errors';
import { describeUserAgent, formatDateTime } from '@/lib/format';
import { keys, useAudit } from '@/lib/queries';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { useConfirm } from '@/ui/confirm';
import { Screen, Section } from '@/ui/layout';
import { Loaded } from '@/ui/state';

export function SystemScreen() {
  return (
    <Screen title={t.system.title}>
      <div className="flex flex-col gap-10">
        <Sessions />
        <Backup />
        <Audit />
      </div>
    </Screen>
  );
}

function Sessions() {
  const query = useQuery({ queryKey: keys.sessions, queryFn: api.sessions.list });
  return (
    <Section title={t.system.sessions}>
      <Loaded query={query}>
        {(sessions) => (
          <ul className="divide-y border-y">
            {sessions
              .toSorted((a, b) => Number(b.current) - Number(a.current))
              .map((session) => (
                <Session key={session.id} session={session} />
              ))}
          </ul>
        )}
      </Loaded>
    </Section>
  );
}

function Session({ session }: { session: SessionRecord }) {
  const client = useQueryClient();
  const confirm = useConfirm();
  const revoke = useMutation({
    mutationFn: () => api.sessions.revoke(session.id),
    onError: toastError,
    onSuccess: () => {
      toast.success(t.system.revoked);
      void client.invalidateQueries({ queryKey: keys.sessions });
    },
  });
  const ask = async () => {
    const yes = await confirm({
      title: t.system.revokeTitle,
      body: t.system.revokeBody,
      action: t.system.revoke,
      danger: true,
    });
    if (yes) revoke.mutate();
  };
  return (
    <li className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
      <div title={session.userAgent}>
        <p className="font-medium">
          {describeUserAgent(session.userAgent)}
          {session.current && <span className="ml-2 text-muted">{t.system.current}</span>}
        </p>
        <p className="text-[0.8125rem] text-muted">
          {t.system.sessionDates(
            formatDateTime(session.createdAt),
            formatDateTime(session.expiresAt),
          )}
        </p>
      </div>
      {!session.current && (
        <Button size="sm" disabled={revoke.isPending} onClick={ask}>
          {t.system.revoke}
        </Button>
      )}
    </li>
  );
}

function Backup() {
  const backup = useMutation({
    mutationFn: api.backup,
    onError: toastError,
    onSuccess: (blob) =>
      download(blob, `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`),
  });
  return (
    <Section title={t.system.backup}>
      <p className="mb-3 max-w-prose text-muted">{t.system.backupBody}</p>
      <Button disabled={backup.isPending} onClick={() => backup.mutate()}>
        <Download />
        {t.system.backupAction}
      </Button>
    </Section>
  );
}

function Audit() {
  const query = useAudit();
  return (
    <Section title={t.system.audit}>
      <Loaded query={query}>
        {(records) =>
          records.length === 0 ? (
            <p className="text-muted">{t.system.auditEmpty}</p>
          ) : (
            <>
              <ul className="divide-y border-y">
                {records.map((record) => (
                  <li
                    key={record.id}
                    className="grid gap-x-4 py-2 sm:grid-cols-[11rem_15rem_minmax(0,1fr)]"
                  >
                    <time dateTime={record.createdAt} className="text-muted tabular-nums">
                      {formatDateTime(record.createdAt)}
                    </time>
                    <span>{t.system.actions[record.action] ?? record.action}</span>
                    <span className="truncate text-[0.8125rem] text-muted" title={record.target}>
                      {record.target}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[0.8125rem] text-muted">{t.system.auditNote}</p>
            </>
          )
        }
      </Loaded>
    </Section>
  );
}
