import type { Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { invalidInput, invalidSchema, notFound, tooLarge } from './errors';

export const limitBody = (maxSize: number) =>
  bodyLimit({
    maxSize,
    onError: () => {
      throw tooLarge();
    },
  });

export function parse<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success) throw invalidSchema(result.error);
  return result.data;
}

export async function readJson<T extends z.ZodType>(c: Context, schema: T): Promise<z.output<T>> {
  if (!/^application\/json\s*(;|$)/i.test(c.req.header('Content-Type') ?? ''))
    throw invalidInput('Content-Type must be application/json');
  const value = await c.req.json().catch(() => {
    throw invalidInput('The body is not valid JSON');
  });
  return parse(schema, value);
}

/** An id that is not a UUID cannot exist, so it never reaches the database. */
export function readId(c: Context, name = 'id'): string {
  const id = c.req.param(name);
  if (!z.uuid().safeParse(id).success) throw notFound();
  return id as string;
}
