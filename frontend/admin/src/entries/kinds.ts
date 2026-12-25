import {
  type EntryData,
  type EntryKind,
  type EntryRecord,
  type LocalizedText,
  SECTION_KEYS,
} from '@portfolio/contract';
import { displayText, formatPeriod } from '@/lib/format';
import { t } from '@/strings';

const none = (): LocalizedText => ({ vi: '', en: '' });
const noPeriod = { start: null, end: null, current: false };

/** What a new record of each kind starts with. */
export const emptyEntry: { [K in EntryKind]: EntryData<K> } = {
  profile: {
    fullName: none(),
    headline: none(),
    location: none(),
    summary: none(),
    goals: none(),
    openToWork: false,
    openToWorkNote: none(),
    portraitId: null,
  },
  settings: {
    siteTitle: none(),
    siteDescription: none(),
    logoText: '',
    accentLight: '#17614c',
    accentDark: '#8ccfb4',
    socialImageId: null,
    sections: SECTION_KEYS.map((key) => ({ key, visible: true })),
  },
  experience: {
    organization: none(),
    role: none(),
    employmentType: none(),
    location: none(),
    description: none(),
    ...noPeriod,
    tags: [],
    url: null,
    logoId: null,
  },
  project: {
    slug: '',
    name: none(),
    summary: none(),
    problem: none(),
    role: none(),
    result: none(),
    ...noPeriod,
    tags: [],
    featured: false,
    repoUrl: null,
    demoUrl: null,
    coverId: null,
    galleryIds: [],
  },
  education: {
    school: none(),
    degree: none(),
    field: none(),
    grade: none(),
    description: none(),
    ...noPeriod,
    url: null,
    logoId: null,
  },
  certificate: {
    name: none(),
    issuer: none(),
    issued: null,
    expires: null,
    credentialId: '',
    verifyUrl: null,
    logoId: null,
    fileId: null,
  },
  skillGroup: { name: none(), skills: [] },
  award: { name: none(), issuer: none(), date: null, description: none(), imageId: null },
  activity: {
    organization: none(),
    role: none(),
    description: none(),
    ...noPeriod,
    logoId: null,
  },
  contact: { type: 'email', label: none(), value: '' },
};

type Summary<K extends EntryKind> = (data: EntryData<K>) => { title: string; detail: string };

const join = (...parts: string[]) => parts.filter(Boolean).join(', ');
const optional = (text: LocalizedText) => text.vi || text.en;

const summaries: { [K in EntryKind]: Summary<K> } = {
  profile: () => ({ title: t.entries.profile.menu, detail: '' }),
  settings: () => ({ title: t.entries.settings.menu, detail: '' }),
  experience: (d) => ({
    title: displayText(d.role),
    detail: join(optional(d.organization), formatPeriod(d.start, d.end, d.current)),
  }),
  project: (d) => ({
    title: displayText(d.name),
    detail: join(
      formatPeriod(d.start, d.end, d.current),
      d.featured ? (t.entries.project.fields.featured ?? '') : '',
    ),
  }),
  education: (d) => ({
    title: displayText(d.school),
    detail: join(optional(d.degree), optional(d.field), formatPeriod(d.start, d.end, d.current)),
  }),
  certificate: (d) => ({
    title: displayText(d.name),
    detail: join(optional(d.issuer), formatPeriod(d.issued, d.expires, false)),
  }),
  skillGroup: (d) => ({ title: displayText(d.name), detail: d.skills.join(', ') }),
  award: (d) => ({
    title: displayText(d.name),
    detail: join(optional(d.issuer), formatPeriod(d.date, null, false)),
  }),
  activity: (d) => ({
    title: displayText(d.role),
    detail: join(optional(d.organization), formatPeriod(d.start, d.end, d.current)),
  }),
  contact: (d) => ({ title: optional(d.label) || t.contactTypes[d.type], detail: d.value }),
};

export function summarize<K extends EntryKind>(kind: K, data: EntryData<K>) {
  const summary: Summary<K> = summaries[kind];
  return summary(data);
}

export const entryPath = ({ kind, id }: Pick<EntryRecord, 'kind' | 'id'>) =>
  kind === 'profile' || kind === 'settings' ? `/${kind}` : `/entries/${kind}/${id}`;
