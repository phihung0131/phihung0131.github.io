import type { DocNode, LocalizedText, PublicPage } from '@portfolio/contract';
import {
  br,
  callout,
  code,
  doc,
  h,
  hr,
  id,
  image,
  link,
  marked,
  ol,
  p,
  quote,
  t,
  table,
  tasks,
  ul,
} from './build';

type Input = {
  key: string;
  parent?: string;
  title: LocalizedText;
  excerpt: LocalizedText;
  body: { vi: DocNode; en: DocNode };
  tags?: string[];
  cover?: string;
  icon?: string;
  published: string;
  updated?: string;
};

const DEPLOYMENT = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: harbour-api
spec:
  replicas: 3
  strategy:
    rollingUpdate:
      maxUnavailable: 0   # never drop below three
      maxSurge: 1`;
const PROBE = `// Ready means "can serve users", not "the process has started".
func ready(w http.ResponseWriter, r *http.Request) {
	if err := db.PingContext(r.Context()); err != nil {
		http.Error(w, "database unavailable", http.StatusServiceUnavailable)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}`;

const note = (vi: string, en: string) => ({ vi: doc(p(vi)), en: doc(p(en)) });

const inputs: Input[] = [
  {
    key: 'kubernetes',
    title: t('Kubernetes cho đội nhỏ', 'Kubernetes for small teams'),
    excerpt: t(
      'Những phần thật sự cần dùng, và những phần có thể bỏ qua trong năm đầu.',
      'The parts you really need, and the parts you can ignore in the first year.',
    ),
    body: {
      vi: doc(
        p('Chủ đề này ghi lại cách tôi vận hành cụm Kubernetes với đội dưới mười người.'),
        p('Bắt đầu từ trang triển khai, sau đó đọc phần xử lý sự cố.'),
      ),
      en: doc(
        p('This topic records how I run Kubernetes clusters with teams of fewer than ten people.'),
        p('Start with the deployment page, then read about incidents.'),
      ),
    },
    tags: ['Kubernetes'],
    published: '2025-02-10T02:00:00.000Z',
  },
  {
    key: 'trien-khai',
    parent: 'kubernetes',
    title: t('Triển khai không gián đoạn', 'Deploying without downtime'),
    excerpt: t(
      'Ba thiết lập giúp người dùng không nhận ra bạn vừa phát hành phiên bản mới.',
      'Three settings that keep users from noticing that you just released.',
    ),
    cover: 'facade',
    tags: ['Kubernetes', 'Go', 'SRE'],
    published: '2025-09-18T02:00:00.000Z',
    updated: '2025-11-04T09:30:00.000Z',
    body: {
      vi: doc(
        p(
          'Phát hành an toàn không cần công cụ đắt tiền. Phần lớn sự cố tôi từng xử lý đến từ ',
          marked('ba thiết lập bị bỏ quên', 'bold'),
          ': số bản sao tối thiểu, kiểm tra sẵn sàng và thời gian tắt.',
        ),
        h(2, 'Giữ đủ bản sao trong lúc cập nhật'),
        p(
          'Đặt ',
          marked('maxUnavailable: 0', 'code'),
          ' để cụm luôn tạo bản mới trước khi xoá bản cũ. Xem thêm ',
          link('tài liệu mẫu', 'https://example.com/docs'),
          '.',
        ),
        code('yaml', DEPLOYMENT),
        callout('info', 'Cần ít nhất một phần tư tài nguyên trống để tạo thêm bản sao tạm thời.'),
        h(2, 'Kiểm tra sẵn sàng phải nói thật'),
        p(
          'Một tiến trình đã chạy chưa chắc đã phục vụ được người dùng. Hãy kiểm tra cả cơ sở dữ liệu.',
        ),
        code('go', PROBE),
        callout(
          'warning',
          'Đừng gọi dịch vụ của bên thứ ba trong bước kiểm tra này. Khi họ gặp sự cố, bạn cũng sẽ ngừng theo.',
        ),
        h(3, 'So sánh ba loại kiểm tra'),
        table(
          ['Loại', 'Câu hỏi', 'Khi thất bại', 'Chu kỳ gợi ý'],
          ['Khởi động', 'Ứng dụng đã nạp xong chưa?', 'Chờ thêm, sau đó khởi động lại', '5 giây'],
          ['Sẵn sàng', 'Có phục vụ được người dùng không?', 'Tạm ngừng nhận lưu lượng', '10 giây'],
          ['Còn sống', 'Tiến trình có bị treo không?', 'Khởi động lại', '30 giây'],
        ),
        h(2, 'Tắt một cách lịch sự'),
        p(
          'Khi nhận tín hiệu dừng, ứng dụng cần làm theo thứ tự. ',
          marked('Đừng thoát ngay', 'italic'),
          ', và ',
          marked('đừng bỏ qua bước nào', 'underline'),
          '.',
        ),
        ol(
          1,
          'Báo rằng mình không còn sẵn sàng.',
          'Chờ năm giây để bộ cân bằng tải cập nhật.',
          [
            p('Hoàn tất các yêu cầu đang xử lý:'),
            ul('Yêu cầu ngắn: chờ xong.', 'Yêu cầu dài: lưu trạng thái.'),
          ],
          'Đóng kết nối và thoát.',
        ),
        image(
          'plan',
          'Sơ đồ mặt bằng minh hoạ luồng dữ liệu',
          'Luồng yêu cầu đi qua ba khu vực. Hình minh hoạ.',
        ),
        h(2, 'Danh sách trước khi phát hành'),
        tasks(
          [true, 'Có ít nhất ba bản sao.'],
          [true, 'Kiểm tra sẵn sàng có gọi cơ sở dữ liệu.'],
          [false, 'Đã diễn tập quay lại phiên bản cũ trong tuần này.'],
        ),
        quote('Một lần phát hành tốt là lần không ai nhắc đến.'),
        h(3, 'Khi vẫn gặp lỗi'),
        h(4, 'Quay lại trước, tìm nguyên nhân sau'),
        p(
          'Quay lại phiên bản trước rồi mới tìm nguyên nhân.',
          br,
          marked('Sửa tiếp trên môi trường thật', 'strike'),
          ' không phải là một kế hoạch.',
        ),
        callout('danger', 'Không chạy lệnh xoá trên cụm thật khi đang mệt.'),
        callout('success', 'Ghi lại mốc thời gian ngay trong lúc xử lý, đừng để đến hôm sau.'),
        hr,
        p('Phần tiếp theo nói về cách đọc biểu đồ trong mười phút đầu của một sự cố.'),
      ),
      en: doc(
        p(
          'Safe releases do not need expensive tools. Most incidents I have handled came from ',
          marked('three forgotten settings', 'bold'),
          ': minimum replicas, readiness checks and shutdown time.',
        ),
        h(2, 'Keep enough replicas during an update'),
        p(
          'Set ',
          marked('maxUnavailable: 0', 'code'),
          ' so the cluster always starts a new copy before it removes an old one. See the ',
          link('sample documentation', 'https://example.com/docs'),
          '.',
        ),
        code('yaml', DEPLOYMENT),
        callout(
          'info',
          'You need about a quarter of your capacity free for the temporary extra copy.',
        ),
        h(2, 'A readiness check must tell the truth'),
        p('A running process is not always able to serve users. Check the database as well.'),
        code('go', PROBE),
        callout(
          'warning',
          'Do not call third-party services in this check. When they go down, you will go down with them.',
        ),
        h(3, 'Three checks compared'),
        table(
          ['Check', 'Question', 'On failure', 'Suggested interval'],
          [
            'Startup',
            'Has the application finished loading?',
            'Wait longer, then restart',
            '5 seconds',
          ],
          ['Readiness', 'Can it serve users?', 'Stop sending traffic', '10 seconds'],
          ['Liveness', 'Is the process stuck?', 'Restart', '30 seconds'],
        ),
        h(2, 'Shut down politely'),
        p(
          'When the stop signal arrives, the application must follow an order. ',
          marked('Do not exit at once', 'italic'),
          ', and ',
          marked('do not skip a step', 'underline'),
          '.',
        ),
        ol(
          1,
          'Report that you are no longer ready.',
          'Wait five seconds for the load balancer to notice.',
          [
            p('Finish the requests in progress:'),
            ul('Short requests: wait.', 'Long requests: save their state.'),
          ],
          'Close connections and exit.',
        ),
        image(
          'plan',
          'Floor plan that illustrates the flow of data',
          'Requests pass through three areas. Illustration.',
        ),
        h(2, 'Checklist before a release'),
        tasks(
          [true, 'At least three replicas.'],
          [true, 'The readiness check calls the database.'],
          [false, 'Rollback practised this week.'],
        ),
        quote('A good release is one nobody talks about.'),
        h(3, 'When it still fails'),
        h(4, 'Roll back first, investigate later'),
        p(
          'Return to the previous version, then look for the cause.',
          br,
          marked('Fixing forward in production', 'strike'),
          ' is not a plan.',
        ),
        callout('danger', 'Never run a delete command on the live cluster when you are tired.'),
        callout('success', 'Write down the timeline during the incident, not the day after.'),
        hr,
        p('The next part covers how to read the charts in the first ten minutes of an incident.'),
      ),
    },
  },
  {
    key: 'su-co',
    parent: 'kubernetes',
    title: t('Xử lý sự cố', 'Handling incidents'),
    excerpt: t(
      'Mười phút đầu quyết định mười giờ sau.',
      'The first ten minutes decide the next ten hours.',
    ),
    body: note(
      'Ưu tiên giảm ảnh hưởng tới người dùng, sau đó mới tìm nguyên nhân gốc.',
      'Reduce the impact on users first. Look for the root cause afterwards.',
    ),
    tags: ['SRE'],
    published: '2025-10-02T02:00:00.000Z',
  },
  {
    key: 'doc-bieu-do',
    parent: 'su-co',
    title: t('Đọc biểu đồ dưới áp lực', 'Reading charts under pressure'),
    excerpt: t(
      'Bốn câu hỏi theo đúng thứ tự, để không lạc giữa hai mươi bảng điều khiển.',
      'Four questions in the right order, so you do not get lost among twenty dashboards.',
    ),
    body: {
      vi: doc(
        p('Khi điện thoại reo lúc nửa đêm, hãy trả lời lần lượt bốn câu hỏi.'),
        ol(
          1,
          'Người dùng nào bị ảnh hưởng?',
          'Từ lúc nào?',
          'Thay đổi gần nhất là gì?',
          'Có quay lại được không?',
        ),
      ),
      en: doc(
        p('When the phone rings at midnight, answer four questions in turn.'),
        ol(
          1,
          'Which users are affected?',
          'Since when?',
          'What changed last?',
          'Can we roll back?',
        ),
      ),
    },
    tags: ['SRE', 'Grafana'],
    cover: 'arches',
    published: '2025-11-20T02:00:00.000Z',
  },
  {
    key: 'mau-bien-ban',
    parent: 'doc-bieu-do',
    title: t('Mẫu biên bản sự cố', 'Incident report template'),
    excerpt: t('Một trang, năm mục, không đổ lỗi.', 'One page, five headings, no blame.'),
    body: note(
      'Biên bản tốt mô tả điều hệ thống đã cho phép xảy ra, không phải ai đã làm sai.',
      'A good report describes what the system allowed to happen, not who made a mistake.',
    ),
    published: '2025-11-28T02:00:00.000Z',
  },
  {
    key: 'nha-may',
    title: t('Tự dựng phòng máy tại nhà', 'A home lab that lasts'),
    excerpt: t(
      'Ba máy cũ, một bộ chuyển mạch và rất nhiều bài học về điện.',
      'Three old machines, one switch and many lessons about electricity.',
    ),
    body: { vi: doc({ type: 'paragraph' }), en: doc({ type: 'paragraph' }) },
    published: '2025-05-05T02:00:00.000Z',
  },
  {
    key: 'mang-noi-bo',
    parent: 'nha-may',
    title: t('Chia mạng nội bộ', 'Splitting the home network'),
    excerpt: t(
      'Tách thiết bị thông minh khỏi máy làm việc bằng ba mạng ảo.',
      'Keep smart devices away from work machines with three virtual networks.',
    ),
    body: {
      vi: doc(
        p('Mỗi nhóm thiết bị có một mạng riêng và một quy tắc ra ngoài.'),
        code(
          'bash',
          'ip link add link eth0 name eth0.20 type vlan id 20\nip addr add 10.0.20.1/24 dev eth0.20',
        ),
        code(null, 'eth0.20   thiết bị thông minh\neth0.30   khách'),
      ),
      en: doc(
        p('Each group of devices has its own network and one outbound rule.'),
        code(
          'bash',
          'ip link add link eth0 name eth0.20 type vlan id 20\nip addr add 10.0.20.1/24 dev eth0.20',
        ),
        code(null, 'eth0.20   smart devices\neth0.30   guests'),
      ),
    },
    tags: ['Linux'],
    published: '2025-06-14T02:00:00.000Z',
  },
];

export const pages: PublicPage[] = inputs.map((input, index) => ({
  id: id(`page-${input.key}`),
  parentId: input.parent ? id(`page-${input.parent}`) : null,
  position: index,
  slug: input.key,
  data: {
    title: input.title,
    excerpt: input.excerpt,
    body: input.body,
    icon: input.icon ?? '',
    tags: input.tags ?? [],
    coverId: input.cover ? id(input.cover) : null,
  },
  publishedAt: input.published,
  updatedAt: input.updated ?? input.published,
}));
