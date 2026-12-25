import type { EntryData, SiteSnapshot } from '@portfolio/contract';
import { id, same, t } from './build';

const list = <T extends object>(kind: string, items: T[]) =>
  items.map((data, index) => ({ id: id(`${kind}-${index}`), data }));

export const profile: EntryData<'profile'> = {
  fullName: same('Đỗ Nguyễn Minh Khôi'),
  headline: t(
    'Kỹ sư hạ tầng đám mây. Tôi giúp các đội nhỏ phát hành phần mềm mỗi ngày mà vẫn ngủ ngon.',
    'Cloud infrastructure engineer. I help small teams ship every day and still sleep at night.',
  ),
  location: t('Thành phố Hồ Chí Minh', 'Ho Chi Minh City, Vietnam'),
  summary: t(
    'Bảy năm qua tôi xây và vận hành hạ tầng cho các sản phẩm thanh toán, giáo dục và bán lẻ. Tôi thích những hệ thống nhỏ gọn, dễ hiểu và có thể khôi phục trong vài phút.\n\nCông việc của tôi thường bắt đầu từ một câu hỏi đơn giản: nếu máy chủ này biến mất lúc hai giờ sáng thì sao? Từ đó tôi chuẩn hoá môi trường bằng mã, viết quy trình triển khai, đặt cảnh báo đúng chỗ và ghi lại mọi thứ để người đến sau không phải đoán.\n\nNgoài giờ làm, tôi viết sổ tay kỹ thuật bằng hai ngôn ngữ và hướng dẫn sinh viên năm cuối làm đồ án.',
    'For seven years I have built and run infrastructure for payment, education and retail products. I like systems that are small, easy to understand and quick to recover.\n\nMy work usually starts with one plain question: what happens if this server disappears at two in the morning? From there I describe environments as code, write the release process, put alerts where they matter and document everything so the next person does not have to guess.\n\nOutside work I keep an engineering handbook in two languages and mentor final-year students.',
  ),
  goals: t(
    'Trong hai năm tới, tôi muốn dẫn dắt một nhóm nền tảng phục vụ hơn một trăm kỹ sư.\n\n- Đưa thời gian từ lúc gộp mã đến lúc chạy thật xuống dưới mười phút.\n- Hoàn thành chứng chỉ kiến trúc sư bảo mật đám mây.\n- Xuất bản trọn bộ sổ tay vận hành mã nguồn mở bằng tiếng Việt.',
    'Within two years I want to lead a platform team that serves more than a hundred engineers.\n\n- Bring the time from merge to production under ten minutes.\n- Complete a cloud security architect certification.\n- Publish a full open-source operations handbook in Vietnamese.',
  ),
  openToWork: true,
  openToWorkNote: t(
    'Platform Engineer hoặc SRE, từ xa hoặc kết hợp',
    'Platform Engineer or SRE, remote or hybrid',
  ),
  portraitId: id('portrait'),
};

export const settings: EntryData<'settings'> = {
  siteTitle: t('Đỗ Nguyễn Minh Khôi (bản mẫu)', 'Đỗ Nguyễn Minh Khôi (demo)'),
  siteDescription: t(
    'Nội dung minh hoạ, hoàn toàn hư cấu: hồ sơ, dự án và sổ tay kỹ thuật của một kỹ sư hạ tầng đám mây.',
    'Fictional demo content: the profile, projects and engineering handbook of a cloud infrastructure engineer.',
  ),
  logoText: 'Minh Khôi',
  accentLight: '#1d5f4c',
  accentDark: '#9ccfb8',
  socialImageId: null,
  sections: (
    [
      'about',
      'experience',
      'project',
      'goals',
      'skillGroup',
      'certificate',
      'education',
      'award',
      'activity',
      'blog',
      'contact',
    ] as const
  ).map((key) => ({ key, visible: true })),
};

const experience: EntryData<'experience'>[] = [
  {
    organization: t('Lam Giang Pay (hư cấu)', 'Lam Giang Pay (fictional)'),
    role: t('Kỹ sư nền tảng cấp cao', 'Senior Platform Engineer'),
    employmentType: t('Toàn thời gian', 'Full-time'),
    location: t('Thành phố Hồ Chí Minh', 'Ho Chi Minh City'),
    description: t(
      'Phụ trách nền tảng triển khai chung cho 14 đội sản phẩm.\n\n- Chuyển 62 dịch vụ sang Kubernetes mà không có thời gian ngừng ngoài kế hoạch.\n- Rút thời gian phát hành từ 45 phút xuống 8 phút.\n- Giảm 31% chi phí hạ tầng hằng tháng nhờ tự động co giãn theo tải.',
      'Own the shared delivery platform used by 14 product teams.\n\n- Moved 62 services to Kubernetes with no unplanned downtime.\n- Cut release time from 45 minutes to 8.\n- Lowered the monthly infrastructure bill by 31% with load-based scaling.',
    ),
    start: '2023-04',
    end: null,
    current: true,
    tags: ['Kubernetes', 'Terraform', 'Argo CD', 'Prometheus', 'Go'],
    url: 'https://example.com/',
    logoId: id('logo-0'),
  },
  {
    organization: t('Học Liệu Mở (hư cấu)', 'Open Courseware Studio (fictional)'),
    role: t('Kỹ sư DevOps', 'DevOps Engineer'),
    employmentType: t('Toàn thời gian', 'Full-time'),
    location: t('Đà Nẵng, làm việc kết hợp', 'Da Nang, hybrid'),
    description: t(
      'Vận hành nền tảng học trực tuyến có 200.000 học viên trong mùa thi.\n\n- Viết lại toàn bộ hạ tầng bằng Terraform, dựng môi trường mới trong 20 phút.\n- Thiết lập diễn tập khôi phục dữ liệu mỗi quý.',
      'Ran an online learning platform that served 200,000 learners in exam season.\n\n- Rewrote the infrastructure in Terraform; a new environment takes 20 minutes.\n- Set up a data recovery exercise every quarter.',
    ),
    start: '2020-08',
    end: '2023-03',
    current: false,
    tags: ['AWS', 'Terraform', 'GitLab CI', 'PostgreSQL'],
    url: null,
    logoId: id('logo-1'),
  },
  {
    organization: t('Xưởng Phần Mềm Bến Cát (hư cấu)', 'Ben Cat Software Works (fictional)'),
    role: t('Quản trị hệ thống', 'Systems Administrator'),
    employmentType: t('Toàn thời gian', 'Full-time'),
    location: t('Bình Dương', 'Binh Duong'),
    description: t(
      'Quản lý 40 máy chủ Linux và mạng nội bộ cho khối sản xuất. Tự động hoá vá lỗi bằng Ansible, thay cho hai ngày làm tay mỗi tháng.',
      'Managed 40 Linux servers and the internal network for manufacturing. Automated patching with Ansible, replacing two days of manual work each month.',
    ),
    start: '2018-07',
    end: '2020-07',
    current: false,
    tags: ['Linux', 'Ansible', 'Nginx'],
    url: null,
    logoId: id('logo-2'),
  },
];

const project: EntryData<'project'>[] = [
  {
    slug: 'ben-cang',
    name: t('Bến Cảng', 'Harbour'),
    summary: t(
      'Cổng tự phục vụ giúp kỹ sư tạo dịch vụ mới, có sẵn giám sát và quy trình phát hành, trong mười phút.',
      'A self-service portal where engineers create a new service, with monitoring and releases included, in ten minutes.',
    ),
    problem: t(
      'Mỗi dịch vụ mới cần ba phiếu yêu cầu và khoảng một tuần chờ đợi. Các đội sao chép cấu hình của nhau, nên lỗi cũng được sao chép theo.',
      'Each new service needed three tickets and about a week of waiting. Teams copied configuration from each other, so mistakes were copied too.',
    ),
    role: t(
      'Trưởng nhóm kỹ thuật, ba kỹ sư. Tôi thiết kế mô hình mẫu dịch vụ, viết bộ điều khiển bằng Go và phỏng vấn người dùng nội bộ mỗi hai tuần.',
      'Technical lead for three engineers. I designed the service template model, wrote the controller in Go and interviewed internal users every two weeks.',
    ),
    result: t(
      '- 48 dịch vụ mới trong sáu tháng đầu.\n- Thời gian tạo dịch vụ giảm từ 5 ngày xuống 10 phút.\n- 92% đội sản phẩm dùng mẫu chung mà không cần chỉnh sửa.',
      '- 48 new services in the first six months.\n- Time to create a service went from 5 days to 10 minutes.\n- 92% of product teams use the shared template unchanged.',
    ),
    start: '2024-01',
    end: null,
    current: true,
    tags: ['Go', 'Kubernetes', 'React', 'PostgreSQL'],
    featured: true,
    repoUrl: 'https://example.com/harbour',
    demoUrl: 'https://example.com/harbour-demo',
    coverId: id('facade'),
    galleryIds: [id('plan'), id('towers'), id('stairs')],
  },
  {
    slug: 'nhip-tim',
    name: t('Nhịp Tim', 'Heartbeat'),
    summary: t(
      'Hệ thống cảnh báo gom tín hiệu theo trải nghiệm người dùng thay vì theo từng máy chủ.',
      'An alerting system that groups signals by user experience instead of by server.',
    ),
    problem: t(
      'Đội trực nhận trung bình 140 cảnh báo mỗi tuần, phần lớn không cần hành động.',
      'The on-call team received 140 alerts a week on average, and most needed no action.',
    ),
    role: t(
      'Thiết kế mục tiêu mức dịch vụ và viết quy tắc cảnh báo.',
      'Designed the service level objectives and wrote the alert rules.',
    ),
    result: t(
      'Còn 12 cảnh báo mỗi tuần. Thời gian phát hiện sự cố giảm từ 18 phút xuống 3 phút.',
      'Down to 12 alerts a week. Time to detect an incident went from 18 minutes to 3.',
    ),
    start: '2023-06',
    end: '2023-12',
    current: false,
    tags: ['Prometheus', 'Grafana', 'Go'],
    featured: true,
    repoUrl: null,
    demoUrl: null,
    coverId: id('arches'),
    galleryIds: [id('plan')],
  },
  {
    slug: 'kho-lanh',
    name: t('Kho Lạnh', 'Cold Store'),
    summary: t(
      'Sao lưu mã hoá nhiều vùng với diễn tập khôi phục tự động hằng tuần.',
      'Encrypted multi-region backups with an automatic recovery exercise every week.',
    ),
    problem: t(
      'Bản sao lưu tồn tại nhưng chưa ai từng thử khôi phục.',
      'Backups existed, but nobody had ever tried to restore one.',
    ),
    role: t('Người thực hiện chính.', 'Sole engineer.'),
    result: t(
      'Khôi phục 1,2 TB dữ liệu trong 26 phút, được kiểm chứng mỗi tuần.',
      'Restores 1.2 TB in 26 minutes, verified every week.',
    ),
    start: '2022-02',
    end: '2022-09',
    current: false,
    tags: ['AWS', 'Terraform', 'PostgreSQL'],
    featured: true,
    repoUrl: 'https://example.com/cold-store',
    demoUrl: null,
    coverId: id('stairs'),
    galleryIds: [],
  },
  {
    slug: 'so-tay-van-hanh',
    name: t('Sổ tay vận hành', 'Operations handbook'),
    summary: t(
      'Bộ tài liệu mã nguồn mở về xử lý sự cố, viết bằng tiếng Việt.',
      'Open-source documentation on incident response, written in Vietnamese.',
    ),
    problem: t('', ''),
    role: t('', ''),
    result: t('Hơn 900 lượt đánh dấu sao.', 'More than 900 stars.'),
    start: '2021-05',
    end: null,
    current: true,
    tags: ['Markdown', 'Linux'],
    featured: false,
    repoUrl: 'https://example.com/handbook',
    demoUrl: null,
    coverId: null,
    galleryIds: [],
  },
];

const education: EntryData<'education'>[] = [
  {
    school: t('Đại học Kỹ thuật Phương Nam (hư cấu)', 'Southern Technical University (fictional)'),
    degree: t('Kỹ sư', 'Engineer’s degree'),
    field: t('Mạng máy tính và truyền thông', 'Computer networks and communications'),
    grade: t('Loại giỏi, 3,52/4', 'Very good, 3.52/4'),
    description: t(
      'Đồ án tốt nghiệp: cân bằng tải thích ứng cho cụm máy chủ nhỏ.',
      'Final project: adaptive load balancing for small server clusters.',
    ),
    start: '2014-09',
    end: '2018-06',
    current: false,
    url: 'https://example.com/',
    logoId: id('logo-3'),
  },
];

const certificate: EntryData<'certificate'>[] = [
  {
    name: t('Kiến trúc sư đám mây, bậc chuyên gia', 'Cloud Architect, Professional'),
    issuer: t('Học viện Đám mây Mẫu', 'Sample Cloud Academy'),
    issued: '2025-03',
    expires: '2028-03',
    credentialId: 'DEMO-CA-2025-0142',
    verifyUrl: 'https://example.com/verify/0142',
    logoId: id('logo-4'),
    fileId: id('facade'),
  },
  {
    name: t('Quản trị viên Kubernetes', 'Kubernetes Administrator'),
    issuer: t('Hiệp hội Container Mẫu', 'Sample Container Association'),
    issued: '2024-06',
    expires: '2027-06',
    credentialId: 'DEMO-KA-7781',
    verifyUrl: 'https://example.com/verify/7781',
    logoId: id('logo-1'),
    fileId: null,
  },
  {
    name: t('Quản trị hệ thống Linux', 'Linux System Administrator'),
    issuer: t('Viện Nguồn Mở Mẫu', 'Sample Open Source Institute'),
    issued: '2019-10',
    expires: '2022-10',
    credentialId: '',
    verifyUrl: null,
    logoId: id('logo-0'),
    fileId: null,
  },
  {
    name: t('Tiếng Anh học thuật, 7.5', 'Academic English, 7.5'),
    issuer: t('Trung tâm Khảo thí Mẫu', 'Sample Testing Centre'),
    issued: '2021-02',
    expires: null,
    credentialId: '',
    verifyUrl: null,
    logoId: null,
    fileId: null,
  },
  {
    name: t('Mạng máy tính căn bản', 'Networking Essentials'),
    issuer: t('Viện Nguồn Mở Mẫu', 'Sample Open Source Institute'),
    issued: '2018-05',
    expires: null,
    credentialId: '',
    verifyUrl: null,
    logoId: null,
    fileId: null,
  },
  {
    name: t('An toàn thông tin cho kỹ sư', 'Security for Engineers'),
    issuer: t('Viện Nguồn Mở Mẫu', 'Sample Open Source Institute'),
    issued: '2023-11',
    expires: null,
    credentialId: '',
    verifyUrl: null,
    logoId: null,
    fileId: null,
  },
  {
    name: t('Cơ sở dữ liệu vận hành', 'Database Operations'),
    issuer: t('Viện Nguồn Mở Mẫu', 'Sample Open Source Institute'),
    issued: '2022-04',
    expires: null,
    credentialId: '',
    verifyUrl: null,
    logoId: null,
    fileId: null,
  },
];

const skillGroup: EntryData<'skillGroup'>[] = [
  {
    name: t('Nền tảng đám mây', 'Cloud platforms'),
    skills: ['Kubernetes', 'AWS', 'Cloudflare', 'Docker', 'Nginx'],
  },
  {
    name: t('Hạ tầng bằng mã', 'Infrastructure as code'),
    skills: ['Terraform', 'Ansible', 'Argo CD', 'GitHub Actions', 'GitLab CI'],
  },
  {
    name: t('Quan sát hệ thống', 'Observability'),
    skills: ['Prometheus', 'Grafana', 'OpenTelemetry', 'Loki'],
  },
  {
    name: t('Lập trình và dữ liệu', 'Programming and data'),
    skills: ['Go', 'TypeScript', 'Python', 'Bash', 'PostgreSQL', 'Redis'],
  },
];

const award: EntryData<'award'>[] = [
  {
    name: t('Kỹ sư của năm', 'Engineer of the year'),
    issuer: t('Lam Giang Pay (hư cấu)', 'Lam Giang Pay (fictional)'),
    date: '2024-12',
    description: t(
      'Ghi nhận việc đưa nền tảng triển khai chung vào sử dụng trên toàn công ty.',
      'For bringing the shared delivery platform to the whole company.',
    ),
    imageId: id('towers'),
  },
  {
    name: t('Giải nhì cuộc thi An toàn hệ thống', 'Second prize, Systems Security Contest'),
    issuer: t('Hội Sinh viên Kỹ thuật Mẫu', 'Sample Engineering Student Society'),
    date: '2017-11',
    description: t('', ''),
    imageId: null,
  },
];

const activity: EntryData<'activity'>[] = [
  {
    organization: t('Nhóm Hạ tầng Mở (hư cấu)', 'Open Infrastructure Group (fictional)'),
    role: t('Đồng tổ chức', 'Co-organiser'),
    description: t(
      'Tổ chức buổi gặp mặt kỹ thuật hằng tháng, trung bình 60 người tham dự.',
      'Runs a monthly engineering meetup with about 60 attendees.',
    ),
    start: '2022-01',
    end: null,
    current: true,
    logoId: id('logo-2'),
  },
  {
    organization: t(
      'Đại học Kỹ thuật Phương Nam (hư cấu)',
      'Southern Technical University (fictional)',
    ),
    role: t('Cố vấn đồ án', 'Project mentor'),
    description: t(
      'Hướng dẫn 11 sinh viên năm cuối về thiết kế hệ thống.',
      'Mentored 11 final-year students on system design.',
    ),
    start: '2021-09',
    end: '2024-06',
    current: false,
    logoId: id('logo-3'),
  },
];

const contact: EntryData<'contact'>[] = [
  { type: 'email', label: same(''), value: 'minhkhoi@example.com' },
  { type: 'phone', label: same(''), value: '+84 900 000 000' },
  { type: 'zalo', label: same(''), value: '+84 900 000 000' },
  { type: 'linkedin', label: same(''), value: 'https://www.linkedin.com/in/example' },
  { type: 'github', label: same(''), value: 'https://github.com/example' },
];

export const collections: SiteSnapshot['collections'] = {
  experience: list('experience', experience),
  project: list('project', project),
  education: list('education', education),
  certificate: list('certificate', certificate),
  skillGroup: list('skillGroup', skillGroup),
  award: list('award', award),
  activity: list('activity', activity),
  contact: list('contact', contact),
};
