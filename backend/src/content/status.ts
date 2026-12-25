import type { PublishStatus } from '@portfolio/contract';
import { sql } from 'drizzle-orm';

/** Publishing copies `data` byte for byte, so comparing the text is exact. */
export const publishStatus = sql<PublishStatus>`case
  when published_data is null then 'draft'
  when published_data = data then 'published'
  else 'modified' end`;
