import type { Visit, VisitStats } from '@portfolio/contract';
import { and, desc, gte, lt, ne, sql, sum } from 'drizzle-orm';
import { type Db, isoTime } from '../db/client';
import { visitDays, visitPages } from '../db/schema';

const DAY = 24 * 60 * 60 * 1000;
const VIETNAM_OFFSET = 7 * 60 * 60 * 1000;
const PAGE_DETAIL_DAYS = 400;
const CHART_DAYS = 30;
const TOP_PAGES = 10;

export const MAX_VIEWS_PER_DAY = 20_000;
export const MAX_PAGES_PER_DAY = 200;

const vietnamDay = (time: number) => isoTime(time + VIETNAM_OFFSET).slice(0, 10);

export async function countVisit(database: D1Database, visit: Visit, now: number): Promise<void> {
  const day = vietnamDay(now);
  await database.batch([
    database
      .prepare(
        `with today as (
           select coalesce(max(views), 0) as views, coalesce(max(pages), 0) as pages
           from visit_days where day = ?1
         )
         insert into visit_pages (day, path, locale, views)
         select ?1, case
           when pages < ${MAX_PAGES_PER_DAY} or exists (
             select 1 from visit_pages where day = ?1 and path = ?2 and locale = ?3
           ) then ?2 else '' end, ?3, 1
         from today where views < ${MAX_VIEWS_PER_DAY}
         on conflict do update set views = views + 1`,
      )
      .bind(day, visit.path, visit.locale),
    database
      .prepare(
        `insert into visit_days (day, visits, views, pages) values (?1, ?4, 1, 1)
         on conflict do update set
           visits = visits + ?4,
           views = views + 1,
           pages = pages + (
             select count(*) from visit_pages
             where day = ?1 and path = ?2 and locale = ?3 and views = 1
           )
         where views < ${MAX_VIEWS_PER_DAY}`,
      )
      .bind(day, visit.path, visit.locale, visit.first ? 1 : 0),
  ]);
}

export async function readVisitStats(db: Db, now: number): Promise<VisitStats> {
  const dates = Array.from({ length: CHART_DAYS }, (_, i) =>
    vietnamDay(now - (CHART_DAYS - 1 - i) * DAY),
  );
  const firstDate = dates[0] as string;
  const views = sum(visitPages.views).mapWith(Number);
  const [rows, [total], topPages] = await db.batch([
    db.select().from(visitDays).where(gte(visitDays.day, firstDate)),
    db
      .select({
        visits: sql<number>`coalesce(sum(${visitDays.visits}), 0)`,
        views: sql<number>`coalesce(sum(${visitDays.views}), 0)`,
      })
      .from(visitDays),
    db
      .select({ path: visitPages.path, views })
      .from(visitPages)
      .where(and(gte(visitPages.day, firstDate), ne(visitPages.path, '')))
      .groupBy(visitPages.path)
      .orderBy(desc(views), visitPages.path)
      .limit(TOP_PAGES),
  ]);
  const byDate = new Map(rows.map((row) => [row.day, row]));
  const days = dates.map((date) => {
    const row = byDate.get(date);
    return { date, visits: row?.visits ?? 0, views: row?.views ?? 0 };
  });
  const last = (count: number) =>
    days
      .slice(-count)
      .reduce((all, day) => ({ visits: all.visits + day.visits, views: all.views + day.views }), {
        visits: 0,
        views: 0,
      });
  return {
    today: last(1),
    last7Days: last(7),
    last30Days: last(CHART_DAYS),
    total: total ?? { visits: 0, views: 0 },
    days,
    topPages,
  };
}

export const deleteOldVisitPages = (db: Db, now: number) =>
  db.delete(visitPages).where(lt(visitPages.day, vietnamDay(now - PAGE_DETAIL_DAYS * DAY)));
