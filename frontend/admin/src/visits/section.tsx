import type { VisitCount, VisitStats } from '@portfolio/contract';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatNumber } from '@/lib/format';
import { keys, useMe } from '@/lib/queries';
import { t } from '@/strings';
import { Section } from '@/ui/layout';
import { Loaded } from '@/ui/state';
import { VisitChart } from './chart';

const PERIODS = ['today', 'last7Days', 'last30Days', 'total'] as const;
const TOP_PAGES = 5;

export function VisitsSection() {
  const query = useQuery({ queryKey: keys.visits, queryFn: api.visits, staleTime: 60_000 });
  return (
    <Section title={t.visits.title}>
      <Loaded query={query}>
        {(stats) => (stats.total.views === 0 ? <NoVisits /> : <Numbers stats={stats} />)}
      </Loaded>
      <p className="mt-3 text-[0.8125rem] text-muted">{t.visits.ownerNote}</p>
    </Section>
  );
}

const NoVisits = () => (
  <div>
    <p className="font-medium">{t.visits.empty}</p>
    <p className="text-muted">{t.visits.emptyBody}</p>
  </div>
);

function Numbers({ stats }: { stats: VisitStats }) {
  return (
    <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="min-w-0">
        <dl className="mb-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
          {PERIODS.map((period) => (
            <Figure key={period} label={t.visits.periods[period]} count={stats[period]} />
          ))}
        </dl>
        <VisitChart days={stats.days} />
      </div>
      <TopPages pages={stats.topPages} />
    </div>
  );
}

const Figure = ({ label, count }: { label: string; count: VisitCount }) => (
  <div>
    <dt className="text-[0.8125rem] text-muted">{label}</dt>
    <dd className="text-2xl leading-tight font-semibold">
      {formatNumber(count.visits)}
      <span className="sr-only"> {t.visits.visitsUnit}</span>
    </dd>
    <dd className="text-[0.8125rem] text-muted">{t.visits.views(formatNumber(count.views))}</dd>
  </div>
);

function TopPages({ pages }: { pages: VisitStats['topPages'] }) {
  const siteUrl = useMe().data?.siteUrl;
  return (
    <div className="min-w-0">
      <h3 className="mb-1 font-medium">{t.visits.topPages}</h3>
      {pages.length === 0 ? (
        <p className="text-muted">{t.visits.topPagesEmpty}</p>
      ) : (
        <ol className="divide-y border-y">
          {pages.slice(0, TOP_PAGES).map(({ path, views }) => (
            <li key={path}>
              <a
                href={siteUrl && new URL(`vi${path.replace(/\/?$/, '/')}`, siteUrl).href}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 py-1.5 hover:text-accent touch:min-h-11"
              >
                <span className="min-w-0 flex-1 break-words">
                  {path === '/' ? t.visits.home : path}
                </span>
                <span className="shrink-0 text-[0.8125rem] text-muted tabular-nums">
                  {t.visits.views(formatNumber(views))}
                </span>
              </a>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
