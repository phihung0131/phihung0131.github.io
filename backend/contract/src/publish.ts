import { LOCALES, type Locale } from './common';
import type { DocNode } from './pages';

/** True when a document has any visible content. */
export function docHasContent(node: DocNode): boolean {
  if (node.type === 'text') return (node.text ?? '').trim() !== '';
  if (node.type === 'image' || node.type === 'horizontalRule') return true;
  return (node.content ?? []).some(docHasContent);
}

const isDoc = (value: unknown): value is DocNode =>
  typeof value === 'object' && value !== null && (value as DocNode).type === 'doc';

/** True for every value that has a Vietnamese and an English side. */
export const isLocalized = (value: unknown): value is { vi: unknown; en: unknown } =>
  typeof value === 'object' &&
  value !== null &&
  Object.keys(value).length === 2 &&
  'vi' in value &&
  'en' in value;

export const isFilled = (value: unknown) =>
  isDoc(value) ? docHasContent(value) : typeof value === 'string' && value.trim() !== '';

export type MissingTranslation = { field: string; locale: Locale };

/** Fields that must be filled in both languages before publishing, even if both are empty. */
export const REQUIRED_FIELDS: Record<string, readonly string[]> = {
  profile: ['fullName', 'headline'],
  settings: ['siteTitle', 'siteDescription'],
  experience: ['organization', 'role'],
  project: ['name', 'summary'],
  education: ['school'],
  certificate: ['name', 'issuer'],
  skillGroup: ['name'],
  award: ['name'],
  activity: ['organization', 'role'],
  contact: [],
  page: ['title'],
};

/** A localized field blocks publishing when one language is filled and the other is not. */
export function findMissingTranslations(kind: string, data: object): MissingTranslation[] {
  const required = REQUIRED_FIELDS[kind] ?? [];
  return Object.entries(data).flatMap(([field, value]) => {
    if (!isLocalized(value)) return [];
    const empty = LOCALES.filter((locale) => !isFilled(value[locale]));
    const blocks = empty.length === 1 || (empty.length === 2 && required.includes(field));
    return blocks ? empty.map((locale) => ({ field, locale })) : [];
  });
}
