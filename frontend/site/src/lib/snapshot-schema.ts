import {
  COLLECTION_KINDS,
  entrySchemas,
  idSchema,
  MEDIA_LIMITS,
  pageDataSchema,
  type SiteSnapshot,
  slugSchema,
} from '@portfolio/contract';
import { z } from 'zod';

const collectionShape: Record<string, z.ZodType> = Object.fromEntries(
  COLLECTION_KINDS.map((kind) => [
    kind,
    z.array(z.strictObject({ id: idSchema, data: entrySchemas[kind] })),
  ]),
);

const snapshotSchema = z.strictObject({
  generatedAt: z.iso.datetime(),
  profile: entrySchemas.profile.nullable(),
  settings: entrySchemas.settings.nullable(),
  collections: z.strictObject(collectionShape),
  pages: z.array(
    z.strictObject({
      id: idSchema,
      parentId: idSchema.nullable(),
      position: z.number().int(),
      slug: slugSchema,
      data: pageDataSchema,
      publishedAt: z.iso.datetime(),
      updatedAt: z.iso.datetime(),
    }),
  ),
  media: z.array(
    z.strictObject({
      id: idSchema,
      filename: z.string(),
      mime: z.enum(MEDIA_LIMITS.types),
      size: z.number().int(),
      width: z.number().int().nullable(),
      height: z.number().int().nullable(),
      alt: z.strictObject({ vi: z.string(), en: z.string() }),
      createdAt: z.iso.datetime(),
    }),
  ),
});

const MAX_REPORTED = 10;

/** The error names the fields and never their values, because build logs are public. */
export function parseSnapshot(value: unknown): SiteSnapshot {
  const result = snapshotSchema.safeParse(value);
  if (result.success) return result.data as unknown as SiteSnapshot;
  const issues = result.error.issues
    .slice(0, MAX_REPORTED)
    .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.code}`);
  throw new Error(`The snapshot does not match the contract:\n  ${issues.join('\n  ')}`);
}
