import type { EntryData, Locale } from '@portfolio/contract';
import { useStrings } from '../i18n/strings';

type Contact = EntryData<'contact'>;

export function contactHref({ type, value }: Pick<Contact, 'type' | 'value'>): string {
  if (type === 'email') return `mailto:${value}`;
  if (type === 'phone') return `tel:${value.replaceAll(' ', '')}`;
  if (type === 'zalo') return `https://zalo.me/${value.replace(/\D/g, '')}`;
  return value;
}

export const contactText = ({ value }: Pick<Contact, 'value'>) =>
  value.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');

export const contactLabel = (contact: Contact, locale: Locale) =>
  contact.label[locale] || useStrings(locale).contactTypes[contact.type];
