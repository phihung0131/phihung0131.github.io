import type { LocalizedText } from '@portfolio/contract';
import { t } from '@/strings';

const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

export const formatNumber = (value: number) => value.toLocaleString('vi-VN');

export function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} MB`;
}

export const displayText = (text: LocalizedText) => text.vi || text.en || t.common.untitled;

export function formatPeriod(start: string | null, end: string | null, current: boolean) {
  const month = (value: string) => value.split('-').reverse().join('/');
  const from = start ? month(start) : '';
  const to = current ? t.common.now : end ? month(end) : '';
  return [from, to].filter(Boolean).join(' – ');
}

const BROWSERS: [RegExp, string][] = [
  [/Edg\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/Firefox\//, 'Firefox'],
  [/Chrome\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];
const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPad/, 'iOS'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Mac OS X/, 'macOS'],
  [/Linux/, 'Linux'],
];

export function describeUserAgent(userAgent: string) {
  const find = (list: [RegExp, string][]) => list.find(([pattern]) => pattern.test(userAgent))?.[1];
  const parts = [find(BROWSERS), find(SYSTEMS)].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : t.system.unknownDevice;
}
