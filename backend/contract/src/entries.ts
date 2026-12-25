import { z } from 'zod';
import { httpsUrlSchema, idSchema, localizedText, slugSchema, yearMonthSchema } from './common';

const mediaRef = idSchema.nullable();
const optionalUrl = httpsUrlSchema.nullable();
const period = { start: yearMonthSchema.nullable(), end: yearMonthSchema.nullable() };
const tags = z.array(z.string().trim().min(1).max(40)).max(30);

export const SECTION_KEYS = [
  'about',
  'goals',
  'experience',
  'project',
  'education',
  'certificate',
  'skillGroup',
  'award',
  'activity',
  'blog',
  'contact',
] as const;

export const CONTACT_TYPES = [
  'email',
  'phone',
  'zalo',
  'linkedin',
  'github',
  'facebook',
  'website',
] as const;

/** Every editable portfolio record. `profile` and `settings` are singletons. */
export const entrySchemas = {
  profile: z.strictObject({
    fullName: localizedText(120),
    headline: localizedText(200),
    location: localizedText(160),
    summary: localizedText(4000),
    goals: localizedText(4000),
    openToWork: z.boolean(),
    openToWorkNote: localizedText(200),
    portraitId: mediaRef,
  }),
  settings: z.strictObject({
    siteTitle: localizedText(120),
    siteDescription: localizedText(300),
    logoText: z.string().max(40),
    accentLight: z.string().regex(/^#[0-9a-f]{6}$/i),
    accentDark: z.string().regex(/^#[0-9a-f]{6}$/i),
    socialImageId: mediaRef,
    sections: z
      .array(z.strictObject({ key: z.enum(SECTION_KEYS), visible: z.boolean() }))
      .length(SECTION_KEYS.length)
      .refine((s) => new Set(s.map((x) => x.key)).size === s.length, 'Duplicate section'),
  }),
  experience: z.strictObject({
    organization: localizedText(160),
    role: localizedText(160),
    employmentType: localizedText(80),
    location: localizedText(160),
    description: localizedText(6000),
    ...period,
    current: z.boolean(),
    tags,
    url: optionalUrl,
    logoId: mediaRef,
  }),
  project: z.strictObject({
    slug: slugSchema,
    name: localizedText(160),
    summary: localizedText(400),
    problem: localizedText(4000),
    role: localizedText(2000),
    result: localizedText(4000),
    ...period,
    current: z.boolean(),
    tags,
    featured: z.boolean(),
    repoUrl: optionalUrl,
    demoUrl: optionalUrl,
    coverId: mediaRef,
    galleryIds: z.array(idSchema).max(20),
  }),
  education: z.strictObject({
    school: localizedText(160),
    degree: localizedText(160),
    field: localizedText(160),
    grade: localizedText(80),
    description: localizedText(4000),
    ...period,
    current: z.boolean(),
    url: optionalUrl,
    logoId: mediaRef,
  }),
  certificate: z.strictObject({
    name: localizedText(200),
    issuer: localizedText(160),
    issued: yearMonthSchema.nullable(),
    expires: yearMonthSchema.nullable(),
    credentialId: z.string().max(160),
    verifyUrl: optionalUrl,
    logoId: mediaRef,
    fileId: mediaRef,
  }),
  skillGroup: z.strictObject({
    name: localizedText(120),
    skills: z.array(z.string().trim().min(1).max(60)).max(60),
  }),
  award: z.strictObject({
    name: localizedText(200),
    issuer: localizedText(160),
    date: yearMonthSchema.nullable(),
    description: localizedText(2000),
    imageId: mediaRef,
  }),
  activity: z.strictObject({
    organization: localizedText(160),
    role: localizedText(160),
    description: localizedText(4000),
    ...period,
    current: z.boolean(),
    logoId: mediaRef,
  }),
  contact: z
    .strictObject({
      type: z.enum(CONTACT_TYPES),
      label: localizedText(80),
      /** Email address, phone number (also used for Zalo) or https URL, depending on `type`. */
      value: z.string().trim().min(1).max(300),
    })
    .superRefine((c, ctx) => {
      const rule =
        c.type === 'email'
          ? z.email()
          : c.type === 'phone' || c.type === 'zalo'
            ? z.string().regex(/^\+?[0-9 ]{8,20}$/)
            : httpsUrlSchema;
      if (!rule.safeParse(c.value).success)
        ctx.addIssue({ code: 'custom', path: ['value'], message: `Invalid ${c.type}` });
    }),
} as const;

export type EntryKind = keyof typeof entrySchemas;
export type EntryData<K extends EntryKind = EntryKind> = z.infer<(typeof entrySchemas)[K]>;
export const ENTRY_KINDS = Object.keys(entrySchemas) as EntryKind[];
export const SINGLETON_KINDS = ['profile', 'settings'] as const satisfies EntryKind[];
export type SingletonKind = (typeof SINGLETON_KINDS)[number];
export type CollectionKind = Exclude<EntryKind, SingletonKind>;
export const COLLECTION_KINDS = ENTRY_KINDS.filter(
  (k): k is CollectionKind => !(SINGLETON_KINDS as readonly string[]).includes(k),
);
