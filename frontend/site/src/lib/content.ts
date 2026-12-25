import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  type CollectionKind,
  docHasContent,
  type EntryData,
  type Locale,
  SECTION_KEYS,
  type SiteSnapshot,
} from '@portfolio/contract';
import { byPeriod } from './dates';
import { buildTree, flattenTree, type PageNode } from './tree';

/** Downloaded and validated by integrations/content.ts before the build starts. */
export const snapshot: SiteSnapshot = JSON.parse(
  readFileSync(resolve('.content/snapshot.json'), 'utf8'),
);
export const now = snapshot.generatedAt;

export type SectionKey = (typeof SECTION_KEYS)[number];

export const entries = <K extends CollectionKind>(kind: K): EntryData<K>[] =>
  snapshot.collections[kind].map((entry) => entry.data as EntryData<K>);

export const experience = entries('experience').toSorted(byPeriod);
export const education = entries('education').toSorted(byPeriod);
export const activities = entries('activity').toSorted(byPeriod);
export const projects = entries('project');
export const contacts = entries('contact');

const featured = projects.filter((project) => project.featured);
export const homeProjects = (featured.length > 0 ? featured : projects).slice(0, 4);

export const pageTree = buildTree(snapshot.pages);
export const pages = flattenTree(pageTree);

/** Newest articles. Pages that only group others are skipped. */
export const latestPages = (locale: Locale, count?: number): PageNode[] =>
  pages
    .filter((node) => docHasContent(node.page.data.body[locale]))
    .toSorted((a, b) => b.page.publishedAt.localeCompare(a.page.publishedAt))
    .slice(0, count);

const hasContent: Record<SectionKey, boolean> = {
  about: Boolean(snapshot.profile?.summary.vi),
  goals: Boolean(snapshot.profile?.goals.vi),
  experience: experience.length > 0,
  project: projects.length > 0,
  education: education.length > 0,
  certificate: entries('certificate').length > 0,
  skillGroup: entries('skillGroup').length > 0,
  award: entries('award').length > 0,
  activity: activities.length > 0,
  blog: pages.length > 0,
  contact: contacts.length > 0,
};
const configured =
  snapshot.settings?.sections ?? SECTION_KEYS.map((key) => ({ key, visible: true }));

/** Sections to show, in the order the owner chose. */
export const sections: SectionKey[] = configured
  .filter((section) => section.visible && hasContent[section.key])
  .map((section) => section.key);

/** Links to the blog appear once it has a page. */
export const hasBlog = pages.length > 0;

export function siteInfo(locale: Locale) {
  const { profile, settings } = snapshot;
  const name = profile?.fullName[locale] || settings?.siteTitle[locale] || 'Portfolio';
  return {
    name,
    title: settings?.siteTitle[locale] || name,
    description: settings?.siteDescription[locale] || profile?.headline[locale] || '',
    logo: settings?.logoText || name,
  };
}

export const accents = {
  light: snapshot.settings?.accentLight ?? '#1d5f4c',
  dark: snapshot.settings?.accentDark ?? '#9ccfb8',
};
