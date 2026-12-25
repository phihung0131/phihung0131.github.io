import type { Locale } from '@portfolio/contract';

/** Fixed, so that a page shows the same day wherever the build runs. */
const TIME_ZONE = 'Asia/Ho_Chi_Minh';
const LANGUAGE = { vi: 'vi-VN', en: 'en-GB' } as const;

export type Period = { start: string | null; end: string | null; current: boolean };

const monthIndex = (yearMonth: string) => {
  const [year = 0, month = 1] = yearMonth.split('-').map(Number);
  return year * 12 + month - 1;
};

export const toYearMonth = (iso: string) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
  }).format(new Date(iso));

export function formatYearMonth(yearMonth: string, locale: Locale): string {
  const [year = '', month = ''] = yearMonth.split('-');
  if (locale === 'vi') return `${month}/${year}`;
  const name = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(
    new Date(`${yearMonth}-01T00:00:00Z`),
  );
  return `${name} ${year}`;
}

export function formatPeriod(period: Period, locale: Locale): string {
  const end = period.current
    ? { vi: 'nay', en: 'present' }[locale]
    : period.end && formatYearMonth(period.end, locale);
  const start = period.start && formatYearMonth(period.start, locale);
  if (start && end) return start === end ? start : `${start} – ${end}`;
  return start || end || '';
}

/** Counts both the first and the last month, as LinkedIn does. */
export function formatDuration(period: Period, now: string, locale: Locale): string {
  const end = period.current ? toYearMonth(now) : period.end;
  if (!period.start || !end) return '';
  const months = monthIndex(end) - monthIndex(period.start) + 1;
  if (months < 1) return '';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const unit = (count: number, vi: string, en: string) => {
    if (count === 0) return '';
    return locale === 'vi' ? `${count} ${vi}` : `${count} ${en}${count === 1 ? '' : 's'}`;
  };
  return [unit(years, 'năm', 'yr'), unit(rest, 'tháng', 'mo')].filter(Boolean).join(' ');
}

export const isExpired = (expires: string | null, now: string) =>
  expires !== null && monthIndex(expires) < monthIndex(toYearMonth(now));

export const formatDate = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(LANGUAGE[locale], { dateStyle: 'long', timeZone: TIME_ZONE }).format(
    new Date(iso),
  );

/** Newest first. Ongoing items lead, undated items come last. */
export function byPeriod(a: Period, b: Period): number {
  const rank = (p: Period) =>
    p.current ? Number.MAX_SAFE_INTEGER : monthIndex(p.end ?? p.start ?? '0-1');
  return rank(b) - rank(a) || monthIndex(b.start ?? '0-1') - monthIndex(a.start ?? '0-1');
}
