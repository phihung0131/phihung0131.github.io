import { type DocNode, EMPTY_DOC, type PageData, type Visibility } from '@portfolio/contract';
import { type MediaIds, t } from './entries';

export type SeedPage = {
  slug: string;
  data: PageData;
  visibility: Visibility;
  published: boolean;
  children?: SeedPage[];
};

type Mark = NonNullable<DocNode['marks']>[number];

const text = (value: string, ...marks: Mark[]): DocNode =>
  marks.length > 0 ? { type: 'text', text: value, marks } : { type: 'text', text: value };
const node = (type: DocNode['type'], ...content: DocNode[]): DocNode => ({ type, content });
const p = (...content: (string | DocNode)[]) =>
  node('paragraph', ...content.map((item) => (typeof item === 'string' ? text(item) : item)));
const h = (level: number, value: string): DocNode => ({
  type: 'heading',
  attrs: { level },
  content: [text(value)],
});
const code = (language: string, value: string): DocNode => ({
  type: 'codeBlock',
  attrs: { language },
  content: [text(value)],
});
const callout = (tone: string, value: string): DocNode => ({
  type: 'callout',
  attrs: { tone },
  content: [p(value)],
});
const items = (...values: string[]) => values.map((value) => node('listItem', p(value)));
const task = (checked: boolean, value: string): DocNode => ({
  type: 'taskItem',
  attrs: { checked },
  content: [p(value)],
});
const cell = (type: 'tableHeader' | 'tableCell', value: string): DocNode => ({
  type,
  attrs: { colspan: 1, rowspan: 1 },
  content: [p(value)],
});
const table = (header: string[], ...rows: string[][]) =>
  node(
    'table',
    node('tableRow', ...header.map((value) => cell('tableHeader', value))),
    ...rows.map((row) => node('tableRow', ...row.map((value) => cell('tableCell', value)))),
  );
const doc = (...content: DocNode[]) => node('doc', ...content);

type Copy = Record<
  | 'intro'
  | 'marks'
  | 'link'
  | 'why'
  | 'reasons'
  | 'steps'
  | 'first'
  | 'second'
  | 'checklist'
  | 'done'
  | 'todo'
  | 'quote'
  | 'info'
  | 'success'
  | 'warning'
  | 'danger'
  | 'caption'
  | 'zone'
  | 'purpose'
  | 'servers'
  | 'devices'
  | 'end',
  string
>;

/** Shows every node and mark that the contract allows. */
const guide = (c: Copy, imageId: string) =>
  doc(
    p(
      c.intro,
      node('hardBreak'),
      text(c.marks, { type: 'bold' }),
      ' ',
      text('italic', { type: 'italic' }),
      ' ',
      text('strike', { type: 'strike' }),
      ' ',
      text('underline', { type: 'underline' }),
      ' ',
      text('ip addr', { type: 'code' }),
      ' ',
      text(c.link, { type: 'link', attrs: { href: 'https://example.com/docs' } }),
    ),
    h(2, c.why),
    node('bulletList', ...items(...c.reasons.split('|'))),
    { type: 'image', attrs: { mediaId: imageId, alt: c.caption, caption: c.caption } },
    h(2, c.steps),
    { type: 'orderedList', attrs: { start: 1 }, content: items(c.first, c.second) },
    h(3, 'Netplan'),
    code(
      'yaml',
      'network:\n  version: 2\n  vlans:\n    vlan20:\n      id: 20\n      link: eth0\n      addresses: [192.0.2.1/24]',
    ),
    h(4, 'Shell'),
    code('bash', 'sudo netplan try\nip -brief address show vlan20'),
    table([c.zone, 'VLAN', c.purpose], ['LAB', '20', c.servers], ['IOT', '30', c.devices]),
    callout('info', c.info),
    callout('success', c.success),
    callout('warning', c.warning),
    callout('danger', c.danger),
    h(2, c.checklist),
    node('taskList', task(true, c.done), task(false, c.todo)),
    node('blockquote', p(c.quote)),
    { type: 'horizontalRule' },
    p(c.end),
  );

const short = (vi: string[], en: string[]) => ({
  vi: doc(...vi.map((value) => p(value))),
  en: doc(...en.map((value) => p(value))),
});

const page = (
  data: Pick<PageData, 'title' | 'excerpt' | 'body'> & Partial<PageData>,
): PageData => ({ icon: '', tags: [], coverId: null, ...data });

const live = { visibility: 'public', published: true } as const;

export const demoPages = (media: MediaIds): SeedPage[] => [
  {
    ...live,
    slug: 'infrastructure',
    data: page({
      title: t('Hạ tầng', 'Infrastructure'),
      excerpt: t(
        'Ghi chép về mạng, máy chủ và Kubernetes.',
        'Notes about networks, servers and Kubernetes.',
      ),
      icon: '🖧',
      coverId: media.networkCover,
      body: short(
        ['Không gian này gom các ghi chép hạ tầng. Nội dung chỉ là mẫu.'],
        ['This space collects infrastructure notes. The content is sample text.'],
      ),
    }),
    children: [
      {
        ...live,
        slug: 'networking',
        data: page({
          title: t('Mạng', 'Networking'),
          excerpt: t('Từ VLAN đến VPN.', 'From VLANs to VPNs.'),
          icon: '🌐',
          tags: ['network'],
          body: short(
            ['Các bài viết về thiết kế và vận hành mạng.'],
            ['Articles about designing and running networks.'],
          ),
        }),
        children: [
          {
            ...live,
            slug: 'vlan-guide',
            data: page({
              title: t('Chia VLAN cho mạng gia đình', 'Splitting a home network with VLANs'),
              excerpt: t(
                'Tách thiết bị thông minh khỏi máy chủ chỉ với một switch.',
                'Keep smart devices away from your servers with a single switch.',
              ),
              icon: '🔀',
              tags: ['network', 'vlan', 'linux'],
              coverId: media.networkCover,
              body: {
                vi: guide(
                  {
                    intro: 'Bài viết mẫu này minh hoạ mọi thành phần của trình soạn thảo.',
                    marks: 'Chữ đậm',
                    link: 'tài liệu mẫu',
                    why: 'Vì sao cần chia mạng',
                    reasons:
                      'Giới hạn phạm vi khi có sự cố|Dễ áp dụng luật tường lửa|Giảm lưu lượng quảng bá',
                    steps: 'Các bước thực hiện',
                    first: 'Đánh số VLAN và chọn dải địa chỉ.',
                    second: 'Cấu hình cổng trunk trên switch.',
                    checklist: 'Danh sách kiểm tra',
                    done: 'Sao lưu cấu hình cũ',
                    todo: 'Thử lại kết nối giữa các vùng',
                    quote: 'Mạng tốt là mạng mà không ai phải nhắc đến.',
                    info: 'Địa chỉ trong bài thuộc dải dành riêng cho tài liệu.',
                    success: 'Sau bước này, hai vùng không còn nhìn thấy nhau.',
                    warning: 'Luôn giữ một cổng quản trị ngoài VLAN mới.',
                    danger: 'Cấu hình sai trunk có thể làm mất kết nối từ xa.',
                    caption: 'Sơ đồ mạng minh hoạ',
                    zone: 'Vùng',
                    purpose: 'Mục đích',
                    servers: 'Máy chủ thử nghiệm',
                    devices: 'Thiết bị thông minh',
                    end: 'Bài tiếp theo sẽ nói về WireGuard.',
                  },
                  media.monitorCover,
                ),
                en: guide(
                  {
                    intro: 'This sample article shows every element of the editor.',
                    marks: 'Bold text',
                    link: 'sample documentation',
                    why: 'Why split the network',
                    reasons:
                      'Limits how far a problem can spread|Makes firewall rules simple|Reduces broadcast traffic',
                    steps: 'Steps',
                    first: 'Number the VLANs and choose the address ranges.',
                    second: 'Configure the trunk port on the switch.',
                    checklist: 'Checklist',
                    done: 'Back up the old configuration',
                    todo: 'Test the connections between zones again',
                    quote: 'A good network is one that nobody has to talk about.',
                    info: 'The addresses here come from the range reserved for documentation.',
                    success: 'After this step the two zones can no longer see each other.',
                    warning: 'Always keep one management port outside the new VLANs.',
                    danger: 'A wrong trunk configuration can cut off your remote access.',
                    caption: 'Example network diagram',
                    zone: 'Zone',
                    purpose: 'Purpose',
                    servers: 'Test servers',
                    devices: 'Smart devices',
                    end: 'The next article covers WireGuard.',
                  },
                  media.monitorCover,
                ),
              },
            }),
          },
          {
            visibility: 'public',
            published: false,
            slug: 'wireguard',
            data: page({
              title: t('WireGuard trong 10 phút', ''),
              excerpt: t('Bản nháp, chưa dịch.', ''),
              icon: '🔐',
              tags: ['vpn'],
              body: { ...short(['Nội dung đang được viết.'], []), en: EMPTY_DOC },
            }),
          },
        ],
      },
      {
        ...live,
        slug: 'kubernetes',
        data: page({
          title: t('Kubernetes', 'Kubernetes'),
          excerpt: t('Kinh nghiệm vận hành cụm nhỏ.', 'Lessons from running small clusters.'),
          icon: '☸️',
          tags: ['kubernetes'],
          coverId: media.monitorCover,
          body: short(
            [
              'Đặt giới hạn tài nguyên trước khi đưa dịch vụ lên cụm.',
              'Theo dõi số lần khởi động lại của pod.',
            ],
            [
              'Set resource limits before a service reaches the cluster.',
              'Watch how often pods restart.',
            ],
          ),
        }),
      },
      {
        visibility: 'private',
        published: true,
        slug: 'internal-runbook',
        data: page({
          title: t('Sổ tay nội bộ (riêng tư)', 'Internal runbook (private)'),
          excerpt: t('Chỉ chủ trang xem được.', 'Only the owner can see this.'),
          icon: '🔒',
          coverId: media.backupCover,
          body: short(
            ['Trang riêng tư mẫu. Nó không được xuất hiện trên trang công khai.'],
            ['Sample private page. It must never appear on the public site.'],
          ),
        }),
      },
    ],
  },
  {
    ...live,
    slug: 'career',
    data: page({
      title: t('Nghề nghiệp', 'Career'),
      excerpt: t('Học tập và phát triển trong ngành IT.', 'Learning and growing in IT.'),
      icon: '🧭',
      body: short(['Chia sẻ về con đường nghề nghiệp.'], ['Thoughts about a career in IT.']),
    }),
    children: [
      {
        ...live,
        slug: 'learning-plan',
        data: page({
          title: t('Kế hoạch học trong một năm', 'A one-year learning plan'),
          excerpt: t('Mỗi quý một chủ đề.', 'One topic per quarter.'),
          icon: '📚',
          tags: ['learning'],
          body: short(
            ['Quý 1: Linux. Quý 2: mạng. Quý 3: đám mây. Quý 4: giám sát.'],
            ['Quarter 1: Linux. Quarter 2: networks. Quarter 3: cloud. Quarter 4: monitoring.'],
          ),
        }),
      },
    ],
  },
];
