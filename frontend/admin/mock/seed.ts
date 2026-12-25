import type {
  DocNode,
  EntryData,
  EntryKind,
  EntryRecord,
  MessageRecord,
  PageRecord,
  VisitStats,
} from '@portfolio/contract';
import { SECTION_KEYS } from '@portfolio/contract';

const both = (vi: string, en = vi) => ({ vi, en });
const none = both('');
const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();

const paragraph = (text: string): DocNode => ({
  type: 'paragraph',
  content: [{ type: 'text', text }],
});
const cell = (type: 'tableHeader' | 'tableCell', text: string): DocNode => ({
  type,
  attrs: { colspan: 1, rowspan: 1 },
  content: [paragraph(text)],
});
const article = (heading: string, intro: string, note: string): DocNode => ({
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: heading }] },
    paragraph(intro),
    { type: 'callout', attrs: { tone: 'warning' }, content: [paragraph(note)] },
    {
      type: 'codeBlock',
      attrs: { language: 'bash' },
      content: [
        {
          type: 'text',
          text: 'ip link add link eth0 name eth0.20 type vlan id 20\nip addr show eth0.20',
        },
      ],
    },
    {
      type: 'table',
      content: [
        {
          type: 'tableRow',
          content: [cell('tableHeader', 'VLAN'), cell('tableHeader', 'Subnet')],
        },
        { type: 'tableRow', content: [cell('tableCell', '20'), cell('tableCell', '10.0.20.0/24')] },
      ],
    },
    {
      type: 'taskList',
      content: [
        { type: 'taskItem', attrs: { checked: true }, content: [paragraph('Ping gateway')] },
        { type: 'taskItem', attrs: { checked: false }, content: [paragraph('Test DHCP')] },
      ],
    },
  ],
});

export function seedEntries(): EntryRecord[] {
  const positions = new Map<EntryKind, number>();
  const entry = <K extends EntryKind>(
    kind: K,
    data: EntryData<K>,
    extra: Partial<EntryRecord<K>> = {},
  ): EntryRecord<K> => {
    const position = positions.get(kind) ?? 0;
    positions.set(kind, position + 1);
    return {
      id: crypto.randomUUID(),
      kind,
      data,
      position,
      status: 'published',
      staleLocale: null,
      version: 1,
      createdAt: ago(40),
      updatedAt: ago(3),
      publishedAt: ago(20),
      ...extra,
    };
  };
  const draft = { status: 'draft', publishedAt: null } as const;
  const job = {
    location: both('Thành phố Mẫu', 'Sample City'),
    employmentType: both('Toàn thời gian', 'Full time'),
    url: null,
    logoId: null,
  };
  return [
    entry('profile', {
      fullName: both('Nguyễn Văn Mẫu', 'Sample Nguyen'),
      headline: both('Kỹ sư hệ thống và mạng', 'Systems and network engineer'),
      location: both('Thành phố Mẫu, Việt Nam', 'Sample City, Vietnam'),
      summary: both(
        'Hồ sơ thử nghiệm. Tôi thiết kế và vận hành hạ tầng cho các nhóm nhỏ, ưu tiên những hệ thống dễ hiểu và dễ khôi phục.',
        'Demo profile. I design and run infrastructure for small teams, and prefer systems that are easy to understand and to restore.',
      ),
      goals: both('Trở thành kiến trúc sư hạ tầng.', 'Become an infrastructure architect.'),
      openToWork: true,
      openToWorkNote: both('Vị trí Cloud hoặc DevOps', 'Cloud or DevOps roles'),
      portraitId: null,
    }),
    entry('settings', {
      siteTitle: both('Hồ sơ mẫu', 'Demo portfolio'),
      siteDescription: both('Trang thử nghiệm', 'A demo site'),
      logoText: 'NVM',
      accentLight: '#17614c',
      accentDark: '#8ccfb4',
      socialImageId: null,
      sections: SECTION_KEYS.map((key) => ({ key, visible: key !== 'award' })),
    }),
    entry(
      'experience',
      {
        ...job,
        organization: both('Công ty Ví Dụ', 'Example Company'),
        role: both('Kỹ sư hệ thống', 'Systems engineer'),
        description: both(
          'Vận hành cụm máy chủ ảo và mạng nội bộ cho 200 người dùng thử nghiệm.',
          'Ran the virtual servers and the office network for 200 demo users.',
        ),
        start: '2024-03',
        end: null,
        current: true,
        tags: ['Linux', 'Ansible', 'Zabbix'],
      },
      { status: 'modified', staleLocale: 'en' },
    ),
    entry('experience', {
      ...job,
      organization: both('Xưởng Phần Mềm Thử', 'Trial Software Studio'),
      role: both('Thực tập sinh IT', 'IT intern'),
      description: none,
      start: '2023-06',
      end: '2024-02',
      current: false,
      tags: ['Windows Server'],
    }),
    entry(
      'project',
      {
        slug: 'giam-sat-mang',
        name: both('Hệ thống giám sát mạng', ''),
        summary: both('Theo dõi thiết bị và cảnh báo sớm khi đường truyền có vấn đề.', ''),
        problem: none,
        role: none,
        result: none,
        start: '2025-01',
        end: '2025-04',
        current: false,
        tags: ['Grafana', 'SNMP'],
        featured: true,
        repoUrl: 'https://example.com/repo',
        demoUrl: null,
        coverId: null,
        galleryIds: [],
      },
      draft,
    ),
    entry('certificate', {
      name: both('Chứng chỉ Mạng Mẫu', 'Sample Network Certificate'),
      issuer: both('Viện Ví Dụ', 'Example Institute'),
      issued: '2025-05',
      expires: '2028-05',
      credentialId: 'DEMO-0001',
      verifyUrl: 'https://example.com/verify',
      logoId: null,
      fileId: null,
    }),
    entry('skillGroup', {
      name: both('Mạng', 'Networking'),
      skills: ['VLAN', 'BGP', 'OPNsense', 'WireGuard'],
    }),
    entry('contact', { type: 'email', label: none, value: 'owner@example.com' }),
    entry('contact', { type: 'zalo', label: none, value: '+84 900 000 000' }),
  ];
}

export function seedPages(): PageRecord[] {
  const page = (
    title: { vi: string; en: string },
    slug: string,
    parentId: string | null,
    position: number,
    extra: Partial<PageRecord> = {},
  ): PageRecord => ({
    id: crypto.randomUUID(),
    title,
    slug,
    parentId,
    position,
    icon: '',
    visibility: 'public',
    reachable: false,
    status: 'published',
    staleLocale: null,
    version: 1,
    createdAt: ago(30),
    updatedAt: ago(2),
    publishedAt: ago(10),
    data: {
      title,
      excerpt: none,
      body: {
        vi: article(
          'Chia mạng theo mục đích',
          'Mỗi nhóm thiết bị nằm trong một VLAN riêng, nên một máy bị nhiễm không nhìn thấy phần còn lại.',
          'Ghi lại cấu hình cũ trước khi đổi cổng trunk.',
        ),
        en: article(
          'Split the network by purpose',
          'Each group of devices has its own VLAN, so one infected machine cannot see the rest.',
          'Write down the old configuration before you change a trunk port.',
        ),
      },
      icon: '',
      tags: ['network'],
      coverId: null,
    },
    ...extra,
  });
  const draft = { status: 'draft', visibility: 'private', publishedAt: null } as const;
  const notes = page(both('Ghi chú kỹ thuật', 'Engineering notes'), 'ghi-chu', null, 0);
  const network = page(both('Mạng', 'Networking'), 'mang', notes.id, 0);
  const vlan = page(
    both('Thiết kế VLAN cho văn phòng nhỏ', 'VLANs for a small office'),
    'vlan',
    network.id,
    0,
  );
  const wireguard = page(both('WireGuard từ đầu', ''), 'wireguard', network.id, 1, draft);
  const linux = page(both('Linux', 'Linux'), 'linux', notes.id, 1, { status: 'modified' });
  const lab = page(both('Phòng lab tại nhà', 'Home lab'), 'lab', null, 1, {
    visibility: 'private',
  });
  const proxmox = page(both('Cụm Proxmox ba máy', 'Three-node Proxmox'), 'proxmox', lab.id, 0);
  return [notes, network, vlan, wireguard, linux, lab, proxmox];
}

export const seedMessages = (): MessageRecord[] => [
  {
    id: crypto.randomUUID(),
    name: 'Trần Thử Nghiệm',
    email: 'visitor@example.com',
    body: 'Chào bạn,\n\nĐây là thư mẫu. Bên mình đang tìm một kỹ sư hạ tầng, bạn có thể trao đổi tuần này không?\n\n<b>Thẻ HTML phải hiện nguyên văn.</b>',
    locale: 'vi',
    read: false,
    createdAt: ago(0.2),
  },
  {
    id: crypto.randomUUID(),
    name: 'Demo Recruiter',
    email: 'recruiter@example.com',
    body: 'Hello, this is a sample message from the English contact form.',
    locale: 'en',
    read: true,
    createdAt: ago(4),
  },
];

export function seedVisits(): VisitStats {
  const days = Array.from({ length: 30 }, (_, index) => {
    const visits = [3, 5, 0, 8, 12, 7, 4][index % 7] ?? 0;
    const date = new Date(Date.now() - (29 - index) * 86_400_000).toISOString().slice(0, 10);
    return { date, visits, views: visits * 3 };
  });
  const sum = (count: number) => ({
    visits: days.slice(-count).reduce((total, day) => total + day.visits, 0),
    views: days.slice(-count).reduce((total, day) => total + day.views, 0),
  });
  return {
    today: sum(1),
    last7Days: sum(7),
    last30Days: sum(30),
    total: { visits: 1284, views: 3907 },
    days,
    topPages: [
      { path: '/', views: 210 },
      { path: '/blog/ghi-chu/mang/vlan', views: 74 },
      { path: '/projects/kestrel', views: 31 },
    ],
  };
}
