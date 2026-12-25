import { asc } from 'drizzle-orm';
import { type Db, isoTime } from './db/client';
import { entries, media, pages, visitDays } from './db/schema';
import { toMediaRecord } from './media/store';

type StoredContent = { data: string; publishedData: string | null; publishedMedia: string | null };

function toJson({ data, publishedData, publishedMedia: _, ...row }: StoredContent): string {
  return `${JSON.stringify(row).slice(0, -1)},"data":${data},"publishedData":${publishedData}}`;
}

export async function buildBackup(db: Db): Promise<string> {
  const [entryRows, pageRows, mediaRows, visitRows] = await db.batch([
    db.select().from(entries).orderBy(asc(entries.kind), asc(entries.position)),
    db.select().from(pages).orderBy(asc(pages.createdAt)),
    db.select().from(media).orderBy(asc(media.createdAt)),
    db
      .select({ date: visitDays.day, visits: visitDays.visits, views: visitDays.views })
      .from(visitDays)
      .orderBy(asc(visitDays.day)),
  ]);
  const created = isoTime(Date.now());
  return `{"createdAt":"${created}","entries":[${entryRows.map(toJson).join()}],"pages":[${pageRows.map(toJson).join()}],"media":${JSON.stringify(mediaRows.map(toMediaRecord))},"visits":${JSON.stringify(visitRows)}}`;
}
