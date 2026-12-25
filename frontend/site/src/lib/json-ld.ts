import type { Locale } from '@portfolio/contract';
import { contacts, entries, experience, siteInfo, snapshot } from './content';
import { pagePath, sitePath } from './paths';
import type { PageNode } from './tree';

const absolute = (path: string, site: URL | undefined) => new URL(path, site).href;

function person(locale: Locale, site: URL | undefined) {
  const { profile } = snapshot;
  const job = experience.find((item) => item.current);
  const profiles = contacts.filter((contact) => !['email', 'phone', 'zalo'].includes(contact.type));
  return {
    '@type': 'Person',
    name: siteInfo(locale).name,
    url: absolute(pagePath(locale), site),
    ...(profile && { description: profile.headline[locale] }),
    ...(job && {
      jobTitle: job.role[locale],
      worksFor: { '@type': 'Organization', name: job.organization[locale] },
    }),
    ...(profiles.length > 0 && { sameAs: profiles.map((contact) => contact.value) }),
    ...(entries('skillGroup').length > 0 && {
      knowsAbout: entries('skillGroup').flatMap((group) => group.skills),
    }),
  };
}

export const personJsonLd = (locale: Locale, site: URL | undefined) => ({
  '@context': 'https://schema.org',
  '@type': 'ProfilePage',
  mainEntity: person(locale, site),
});

export const postJsonLd = (locale: Locale, { page, path }: PageNode, site: URL | undefined) => ({
  '@context': 'https://schema.org',
  '@type': 'BlogPosting',
  headline: page.data.title[locale],
  description: page.data.excerpt[locale],
  inLanguage: locale,
  datePublished: page.publishedAt,
  dateModified: page.updatedAt,
  keywords: page.data.tags,
  url: absolute(pagePath(locale, 'blog', ...path), site),
  image: absolute(sitePath(`og/${locale}/blog/${path.join('/')}.png`), site),
  author: person(locale, site),
});
