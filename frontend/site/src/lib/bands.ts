import type { SectionKey } from './content';

export type Band = 'tint' | 'slab';

const WANTED: [SectionKey, Band][] = [
  ['contact', 'slab'],
  ['skillGroup', 'tint'],
  ['goals', 'slab'],
];

export function assignBands(sections: SectionKey[]): Partial<Record<SectionKey, Band>> {
  const bands: Partial<Record<SectionKey, Band>> = {};
  for (const [key, band] of WANTED) {
    const index = sections.indexOf(key);
    if (index < 0) continue;
    const before = sections[index - 1];
    const after = sections[index + 1];
    const meetsFooter = !after && key !== 'contact';
    if (!meetsFooter && !(before && bands[before]) && !(after && bands[after])) bands[key] = band;
  }
  return bands;
}
