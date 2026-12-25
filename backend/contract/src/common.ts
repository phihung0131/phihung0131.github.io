import { z } from 'zod';

export const LOCALES = ['vi', 'en'] as const;
export const localeSchema = z.enum(LOCALES);
export type Locale = z.infer<typeof localeSchema>;

export const idSchema = z.uuid();
export const slugSchema = z
  .string()
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

/** Year and month, for example 2024-09. */
export const yearMonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

/** Only https links are stored, which rules out javascript: and data: URLs. */
export const httpsUrlSchema = z.url({ protocol: /^https$/ }).max(2048);

/** Drafts may leave either language empty. Publishing requires both or neither: see publish.ts. */
export const localizedText = (max: number) =>
  z.strictObject({ vi: z.string().max(max), en: z.string().max(max) });
export type LocalizedText = z.infer<ReturnType<typeof localizedText>>;

export const publishStatusSchema = z.enum(['draft', 'published', 'modified']);
export type PublishStatus = z.infer<typeof publishStatusSchema>;
