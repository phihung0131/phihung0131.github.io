import type { PublishStatus } from '@portfolio/contract';
import { sql } from 'drizzle-orm';

export const publishStatus = sql<PublishStatus>`case
  when published_data is null then 'draft'
  when published_data = data then 'published'
  else 'modified' end`;
