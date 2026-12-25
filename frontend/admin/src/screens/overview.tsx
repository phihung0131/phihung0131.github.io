import {
  type EntryRecord,
  findMissingTranslations,
  type Locale,
  type PageSummary,
} from '@portfolio/contract';
import { useMutation } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { entryPath, summarize } from '@/entries/kinds';
import { api } from '@/lib/api';
import { lastDeploy, reportDeploy } from '@/lib/deploy';
import { toastError } from '@/lib/errors';
import { displayText, formatDateTime } from '@/lib/format';
import { useAllEntries, useAudit, useMessages, usePages } from '@/lib/queries';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { Screen, Section } from '@/ui/layout';
import { Loaded } from '@/ui/state';
import { Status, WarnTag } from '@/ui/status';
import { VisitsSection } from '@/visits/section';

type Work = {
  id: string;
  to: string;
  title: string;
  group: string;
  record: EntryRecord | PageSummary;
  problem: string | null;
};

function describeProblem(stale: Locale | null, missing: { locale: Locale }[]) {
  if (missing[0]) return t.overview.missingIn(missing[0].locale);
  return stale && t.overview.staleIn(stale);
}

const fromEntry = (record: EntryRecord): Work => ({
  id: record.id,
  to: entryPath(record),
  title: summarize(record.kind, record.data as never).title,
  group: t.entries[record.kind].menu,
  record,
  problem: describeProblem(record.staleLocale, findMissingTranslations(record.kind, record.data)),
});
const fromPage = (page: PageSummary): Work => ({
  id: page.id,
  to: `/pages/${page.id}`,
  title: displayText(page.title),
  group: t.pages.title,
  record: page,
  problem: describeProblem(
    page.staleLocale,
    findMissingTranslations('page', { title: page.title }),
  ),
});

export function OverviewScreen() {
  const entries = useAllEntries();
  const pages = usePages();
  const messages = useMessages();

  const failed = [...entries, pages].find((query) => query.error);
  const ready = pages.data && entries.every((query) => query.data);
  const work = ready
    ? [...entries.flatMap((query) => query.data ?? []).map(fromEntry), ...pages.data.map(fromPage)]
    : undefined;
  const query = {
    data: work,
    error: failed?.error ?? null,
    refetch: () => Promise.all([...entries, pages].map((item) => item.refetch())),
  };

  return (
    <Screen title={t.overview.title}>
      <DeployWarning />
      <div className="mb-10">
        <VisitsSection />
      </div>
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <Loaded query={query}>
          {(items) => (
            <div className="flex min-w-0 flex-col gap-10">
              <WorkList
                title={t.overview.unpublished}
                empty={t.overview.unpublishedEmpty}
                items={items.filter(({ record }) => record.status !== 'published')}
                mark={({ record }) => <Status status={record.status} />}
              />
              <WorkList
                title={t.overview.translation}
                empty={t.overview.translationEmpty}
                note={t.overview.translationNote}
                items={items.filter(({ problem }) => problem)}
                mark={({ problem }) => <WarnTag>{problem}</WarnTag>}
              />
            </div>
          )}
        </Loaded>
        <div className="flex min-w-0 flex-col gap-10">
          <SiteStatus />
          <Section title={t.overview.unread}>
            <Loaded query={messages}>
              {(all) => {
                const unread = all.filter((message) => !message.read);
                if (unread.length === 0)
                  return <p className="text-muted">{t.overview.unreadEmpty}</p>;
                return (
                  <ul className="divide-y border-y">
                    {unread.slice(0, 5).map((message) => (
                      <li key={message.id}>
                        <Link
                          to={`/inbox?id=${message.id}`}
                          className="block py-2 hover:text-accent touch:py-3"
                        >
                          <span className="block truncate font-medium">{message.name}</span>
                          <span className="block truncate text-[0.8125rem] text-muted">
                            {message.body}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                );
              }}
            </Loaded>
          </Section>
        </div>
      </div>
    </Screen>
  );
}

const SHOWN = 8;

function WorkList({
  title,
  empty,
  note,
  items,
  mark,
}: {
  title: string;
  empty: string;
  note?: string;
  items: Work[];
  mark: (item: Work) => ReactNode;
}) {
  const [all, setAll] = useState(false);
  const rest = items.length - SHOWN;
  return (
    <Section title={title}>
      {items.length === 0 ? (
        <p className="text-muted">{empty}</p>
      ) : (
        <ul className="divide-y border-y">
          {(all ? items : items.slice(0, SHOWN)).map((item) => (
            <li key={item.id}>
              <Link
                to={item.to}
                className="group flex min-h-11 flex-wrap items-center gap-x-4 gap-y-0.5 py-2"
              >
                <span className="min-w-0 flex-1 basis-52">
                  <span className="block truncate font-medium group-hover:text-accent">
                    {item.title}
                  </span>
                  <span className="text-[0.8125rem] text-muted">{item.group}</span>
                </span>
                <span className="text-[0.8125rem]">{mark(item)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {rest > 0 && !all && (
        <Button size="sm" variant="ghost" className="mt-1 -ml-2.5" onClick={() => setAll(true)}>
          {t.overview.more(rest)}
        </Button>
      )}
      {note && <p className="mt-2 text-[0.8125rem] text-muted">{note}</p>}
    </Section>
  );
}

function useRebuild() {
  return useMutation({
    mutationFn: api.deploy,
    onError: toastError,
    onSuccess: (state) => reportDeploy(t.overview.rebuilt, state),
  });
}

function DeployWarning() {
  const rebuild = useRebuild();
  const last = lastDeploy(useAudit().data ?? []);
  if (!last?.failed) return null;
  return (
    <div role="alert" className="mb-8 rounded-md bg-danger-bg px-5 py-4 text-danger">
      <h2 className="text-base font-semibold">{t.overview.deployFailedTitle}</h2>
      <p className="mt-1 max-w-prose">{t.overview.deployFailed(formatDateTime(last.at))}</p>
      <Button
        variant="danger"
        className="mt-3"
        disabled={rebuild.isPending}
        onClick={() => rebuild.mutate()}
      >
        {t.overview.rebuild}
      </Button>
    </div>
  );
}

function SiteStatus() {
  const rebuild = useRebuild();
  const query = useAudit();
  return (
    <Section title={t.overview.site}>
      <Loaded query={query}>
        {(audit) => {
          const last = lastDeploy(audit);
          if (!last) return <p className="text-muted">{t.overview.neverDeployed}</p>;
          return (
            <>
              <p className={last.failed ? 'text-danger' : ''}>
                {last.failed ? t.system.actions['deploy.failed'] : t.overview.deployQueued}
              </p>
              <p className="mt-1 text-[0.8125rem] text-muted">
                {t.overview.lastDeploy(formatDateTime(last.at))}
              </p>
            </>
          );
        }}
      </Loaded>
      <Button className="mt-3" disabled={rebuild.isPending} onClick={() => rebuild.mutate()}>
        {t.overview.rebuild}
      </Button>
    </Section>
  );
}
