import type { EntryData, Locale } from '@portfolio/contract';

type Contact = EntryData<'contact'>;

const TYPE_NAMES: Record<Contact['type'], Record<Locale, string>> = {
  email: { vi: 'Email', en: 'Email' },
  phone: { vi: 'Điện thoại', en: 'Phone' },
  zalo: { vi: 'Zalo', en: 'Zalo' },
  linkedin: { vi: 'LinkedIn', en: 'LinkedIn' },
  github: { vi: 'GitHub', en: 'GitHub' },
  facebook: { vi: 'Facebook', en: 'Facebook' },
  website: { vi: 'Website', en: 'Website' },
};

export function contactHref({ type, value }: Pick<Contact, 'type' | 'value'>): string {
  if (type === 'email') return `mailto:${value}`;
  if (type === 'phone') return `tel:${value.replaceAll(' ', '')}`;
  if (type === 'zalo') return `https://zalo.me/${value.replace(/\D/g, '')}`;
  return value;
}

/** Web addresses are shown without the scheme and the trailing slash. */
export const contactText = ({ value }: Pick<Contact, 'value'>) =>
  value.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');

export const contactLabel = (contact: Contact, locale: Locale) =>
  contact.label[locale] || TYPE_NAMES[contact.type][locale];
