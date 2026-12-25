import {
  type EntryData,
  type EntryKind,
  type LocalizedText,
  SECTION_KEYS,
} from '@portfolio/contract';

export type MediaIds = Record<
  | 'portrait'
  | 'cloudLogo'
  | 'bankLogo'
  | 'schoolLogo'
  | 'issuerLogo'
  | 'networkCover'
  | 'monitorCover'
  | 'backupCover'
  | 'certificate',
  string
>;
export type SeedEntry = {
  [K in EntryKind]: { kind: K; data: EntryData<K>; draft?: boolean };
}[EntryKind];

export const t = (vi: string, en: string): LocalizedText => ({ vi, en });
const none = t('', '');

/** A made-up person. Every name, company, number and link here is fictional. */
export const demoEntries = (media: MediaIds): SeedEntry[] => [
  {
    kind: 'profile',
    data: {
      fullName: t('Trần Minh Demo', 'Minh Demo Tran'),
      headline: t(
        'Kỹ sư hệ thống và đám mây (dữ liệu mẫu)',
        'Systems and Cloud Engineer (demo data)',
      ),
      location: t('Đà Nẵng, Việt Nam', 'Da Nang, Vietnam'),
      summary: t(
        'Đây là hồ sơ hư cấu dùng để thử giao diện.\n\nTôi xây dựng và vận hành hạ tầng cho các đội sản phẩm: mạng, máy chủ Linux, Kubernetes và hệ thống giám sát. Tôi thích biến những việc lặp lại thành mã nguồn và viết tài liệu để cả đội cùng hiểu.',
        'This is a fictional profile for trying out the design.\n\nI build and run infrastructure for product teams: networks, Linux servers, Kubernetes and monitoring. I like turning repeated work into code, and writing documentation that the whole team can follow.',
      ),
      goals: t(
        'Trong hai năm tới, tôi muốn trở thành kỹ sư độ tin cậy (SRE), dẫn dắt việc chuẩn hoá quan sát hệ thống và hướng dẫn các bạn mới vào nghề.',
        'Over the next two years I want to grow into a site reliability role, lead the move to shared observability standards, and mentor people who are new to operations.',
      ),
      openToWork: true,
      openToWorkNote: t(
        'Sẵn sàng cho vị trí SRE hoặc Cloud Engineer',
        'Open to SRE and Cloud Engineer roles',
      ),
      portraitId: media.portrait,
    },
  },
  {
    kind: 'settings',
    data: {
      siteTitle: t('Trần Minh Demo', 'Minh Demo Tran'),
      siteDescription: t(
        'Hồ sơ và sổ tay kỹ thuật của một kỹ sư hệ thống hư cấu.',
        'Portfolio and technical notebook of a fictional systems engineer.',
      ),
      logoText: 'minh.demo',
      accentLight: '#0f766e',
      accentDark: '#5eead4',
      socialImageId: media.networkCover,
      sections: SECTION_KEYS.map((key) => ({ key, visible: true })),
    },
  },
  {
    kind: 'experience',
    data: {
      organization: t('Công ty Mây Mẫu', 'Sample Cloud Co.'),
      role: t('Kỹ sư đám mây', 'Cloud Engineer'),
      employmentType: t('Toàn thời gian', 'Full-time'),
      location: t('Đà Nẵng', 'Da Nang'),
      description: t(
        '- Vận hành 6 cụm Kubernetes cho 40 dịch vụ.\n- Giảm thời gian triển khai từ 45 phút xuống 8 phút nhờ GitOps.\n- Xây dựng bảng theo dõi SLO dùng chung cho các đội.',
        '- Run 6 Kubernetes clusters that host 40 services.\n- Cut deployment time from 45 to 8 minutes with GitOps.\n- Built SLO dashboards that every team shares.',
      ),
      start: '2024-03',
      end: null,
      current: true,
      tags: ['Kubernetes', 'Terraform', 'Argo CD', 'Prometheus'],
      url: 'https://example.com/cloud',
      logoId: media.cloudLogo,
    },
  },
  {
    kind: 'experience',
    data: {
      organization: t('Ngân hàng Ví Dụ', 'Example Bank'),
      role: t('Quản trị viên hệ thống', 'System Administrator'),
      employmentType: t('Toàn thời gian', 'Full-time'),
      location: t('Thành phố Hồ Chí Minh', 'Ho Chi Minh City'),
      description: t(
        '- Quản lý 120 máy chủ Linux và Windows.\n- Tự động hoá việc vá lỗi hằng tháng bằng Ansible.\n- Tham gia diễn tập khôi phục sau thảm hoạ hai lần mỗi năm.',
        '- Managed 120 Linux and Windows servers.\n- Automated monthly patching with Ansible.\n- Took part in disaster recovery drills twice a year.',
      ),
      start: '2021-07',
      end: '2024-02',
      current: false,
      tags: ['Linux', 'Ansible', 'VMware', 'Zabbix'],
      url: null,
      logoId: media.bankLogo,
    },
  },
  {
    kind: 'project',
    data: {
      slug: 'home-lab-network',
      name: t('Mạng phòng lab tại nhà', 'Home lab network'),
      summary: t(
        'Mạng phân đoạn bằng VLAN với tường lửa và VPN, mô tả hoàn toàn bằng mã.',
        'A VLAN-segmented network with a firewall and VPN, described entirely as code.',
      ),
      problem: t(
        'Thiết bị thông minh, máy cá nhân và máy chủ thử nghiệm nằm chung một mạng, nên một thiết bị bị xâm nhập có thể ảnh hưởng tất cả.',
        'Smart devices, personal computers and test servers shared one network, so one compromised device could reach everything.',
      ),
      role: t(
        'Tự thiết kế sơ đồ mạng, viết playbook Ansible và tài liệu vận hành.',
        'Designed the topology, and wrote the Ansible playbooks and the runbook.',
      ),
      result: t(
        'Bốn vùng mạng tách biệt. Dựng lại toàn bộ cấu hình trong 15 phút.',
        'Four isolated zones. The whole configuration can be rebuilt in 15 minutes.',
      ),
      start: '2023-05',
      end: '2023-11',
      current: false,
      tags: ['VLAN', 'WireGuard', 'Ansible'],
      featured: true,
      repoUrl: 'https://example.com/repo/home-lab',
      demoUrl: null,
      coverId: media.networkCover,
      galleryIds: [media.monitorCover, media.backupCover],
    },
  },
  {
    kind: 'project',
    data: {
      slug: 'status-board',
      name: t('Bảng trạng thái dịch vụ', 'Service status board'),
      summary: t(
        'Trang trạng thái nhẹ, tổng hợp cảnh báo từ Prometheus cho người không chuyên.',
        'A light status page that turns Prometheus alerts into plain language.',
      ),
      problem: t(
        'Đội hỗ trợ phải hỏi kỹ sư mỗi khi khách hàng báo lỗi.',
        'The support team had to ask an engineer whenever a customer reported a problem.',
      ),
      role: t('Phát triển backend và triển khai.', 'Backend development and deployment.'),
      result: t(
        'Giảm khoảng một nửa số câu hỏi lặp lại gửi đến đội vận hành.',
        'Roughly halved the repeated questions sent to the operations team.',
      ),
      start: '2024-08',
      end: null,
      current: true,
      tags: ['Go', 'Prometheus', 'Docker'],
      featured: true,
      repoUrl: 'https://example.com/repo/status-board',
      demoUrl: 'https://example.com/status',
      coverId: media.monitorCover,
      galleryIds: [],
    },
  },
  {
    kind: 'project',
    draft: true,
    data: {
      slug: 'backup-checker',
      name: t('Công cụ kiểm tra bản sao lưu', ''),
      summary: t('Tự động khôi phục thử bản sao lưu mỗi tuần.', ''),
      problem: none,
      role: none,
      result: none,
      start: '2025-01',
      end: null,
      current: true,
      tags: ['Python'],
      featured: false,
      repoUrl: null,
      demoUrl: null,
      coverId: media.backupCover,
      galleryIds: [],
    },
  },
  {
    kind: 'education',
    data: {
      school: t('Đại học Công nghệ Mẫu', 'Sample University of Technology'),
      degree: t('Kỹ sư', 'Bachelor of Engineering'),
      field: t('Mạng máy tính và truyền thông', 'Computer networks and communications'),
      grade: t('Loại giỏi', 'Very good'),
      description: t(
        'Đồ án tốt nghiệp: giám sát lưu lượng mạng bằng eBPF.',
        'Final project: network traffic monitoring with eBPF.',
      ),
      start: '2017-09',
      end: '2021-06',
      current: false,
      url: 'https://example.com/university',
      logoId: media.schoolLogo,
    },
  },
  {
    kind: 'certificate',
    data: {
      name: t('Quản trị Kubernetes (mẫu)', 'Kubernetes Administration (sample)'),
      issuer: t('Viện Chứng chỉ Mẫu', 'Sample Certification Institute'),
      issued: '2024-10',
      expires: '2027-10',
      credentialId: 'DEMO-K8S-0001',
      verifyUrl: 'https://example.com/verify/DEMO-K8S-0001',
      logoId: media.issuerLogo,
      fileId: media.certificate,
    },
  },
  {
    kind: 'certificate',
    data: {
      name: t('Kiến trúc đám mây (mẫu)', 'Cloud Architecture (sample)'),
      issuer: t('Viện Chứng chỉ Mẫu', 'Sample Certification Institute'),
      issued: '2023-04',
      expires: null,
      credentialId: 'DEMO-CLOUD-0002',
      verifyUrl: null,
      logoId: media.issuerLogo,
      fileId: null,
    },
  },
  {
    kind: 'skillGroup',
    data: {
      name: t('Hạ tầng', 'Infrastructure'),
      skills: ['Linux', 'Kubernetes', 'Docker', 'Terraform', 'Ansible'],
    },
  },
  {
    kind: 'skillGroup',
    data: {
      name: t('Mạng và bảo mật', 'Networking and security'),
      skills: ['TCP/IP', 'WireGuard', 'pfSense', 'Cloudflare'],
    },
  },
  {
    kind: 'skillGroup',
    data: {
      name: t('Giám sát và lập trình', 'Monitoring and programming'),
      skills: ['Prometheus', 'Grafana', 'Go', 'Python', 'Bash'],
    },
  },
  {
    kind: 'award',
    data: {
      name: t('Nhân viên của năm (mẫu)', 'Employee of the Year (sample)'),
      issuer: t('Công ty Mây Mẫu', 'Sample Cloud Co.'),
      date: '2025-01',
      description: t(
        'Ghi nhận việc chuyển đổi toàn bộ dịch vụ sang GitOps.',
        'For moving every service to GitOps.',
      ),
      imageId: null,
    },
  },
  {
    kind: 'activity',
    data: {
      organization: t('Cộng đồng DevOps Mẫu', 'Sample DevOps Community'),
      role: t('Diễn giả và tình nguyện viên', 'Speaker and volunteer'),
      description: t(
        'Tổ chức buổi chia sẻ hằng quý về Kubernetes và quan sát hệ thống.',
        'Host a quarterly meetup about Kubernetes and observability.',
      ),
      start: '2022-06',
      end: null,
      current: true,
      logoId: media.cloudLogo,
    },
  },
  { kind: 'contact', data: { type: 'email', label: none, value: 'demo@example.com' } },
  { kind: 'contact', data: { type: 'phone', label: none, value: '+84 900 000 000' } },
  { kind: 'contact', data: { type: 'zalo', label: none, value: '+84 900 000 000' } },
  {
    kind: 'contact',
    data: { type: 'linkedin', label: none, value: 'https://www.linkedin.com/in/example' },
  },
  {
    kind: 'contact',
    data: { type: 'github', label: none, value: 'https://github.com/example' },
  },
];
