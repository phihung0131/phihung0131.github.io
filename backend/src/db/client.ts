import { type AnyColumn, type SQL, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';

export const connect = (database: D1Database) => drizzle(database);
export type Db = ReturnType<typeof connect>;

export const isoTime = (ms: number) => new Date(ms).toISOString();

/** Passes any number of values as one parameter, because D1 allows 100 per query. */
export const inJsonList = (column: AnyColumn, values: readonly string[]): SQL =>
  sql`${column} in (select value from json_each(${JSON.stringify(values)}))`;

export function isUniqueViolation(error: unknown): boolean {
  for (let e = error; e instanceof Error; e = e.cause)
    if (e.message.includes('UNIQUE constraint failed')) return true;
  return false;
}
