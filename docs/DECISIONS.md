# Quyết định và lý do

Code không có comment, nên lý do nằm ở đây. Đọc mục liên quan trước khi sửa. Thêm dòng mới vào đúng mục, theo dạng: điều phải giữ, rồi lý do.

## Đăng nhập và quyền

- Cookie phiên là `SameSite=Strict`. Sau khi Google chuyển về, trang admin tự gọi API cùng tên miền nên vẫn dùng được. Cookie của bước đăng nhập là `Lax`, vì trình duyệt phải gửi nó khi Google chuyển về.
- `redirect_uri` lấy từ cấu hình, không bao giờ lấy từ header Host.
- Chữ ký id token không được kiểm tra, vì token đến thẳng từ Google qua TLS (OpenID Connect Core 3.1.3.7). Không bao giờ nhận token từ trình duyệt.
- Thiếu bất kỳ secret nào thì đóng cửa, không cho ai vào.
- Xóa địa chỉ khỏi `ADMIN_EMAILS` thì phiên của địa chỉ đó hết hiệu lực ngay.
- `isLocalRequest` xét cả `ADMIN_ORIGIN`, vì tên máy trong request do client gửi.
- Lần đăng nhập bị từ chối có giới hạn ghi mỗi ngày, để người lạ không làm cạn hạn mức D1 hay đẩy nhật ký thật ra ngoài.
- Bí mật được so sánh qua mã băm, để thời gian xử lý không lộ nội dung hay độ dài.
- `Me.expiresAt` là hạn cuối 7 ngày. Hạn nghỉ 24 giờ đổi theo hoạt động nên không dùng được ở đây.
- Admin đăng xuất bằng cách tải lại toàn trang, để xóa mọi dữ liệu riêng khỏi bộ nhớ.
- API client thử lại một lần sau lỗi 403, vì đăng nhập ở tab khác đổi CSRF token.
- Đường dẫn quay lại sau đăng nhập phải nằm trong app. `//example.com` sẽ dẫn ra ngoài.

## API và database

- Workers Free cho 10 ms CPU mỗi request. Vì vậy snapshot và backup ghép chuỗi JSON đã lưu, không parse lại, và file tải lên tối đa 4 MB.
- D1 cho 100 tham số mỗi câu lệnh, nên danh sách id được truyền thành một chuỗi JSON.
- Kiểm tra `version` nằm trong chính câu UPDATE, để hai lần ghi cùng lúc không thể cùng thành công. Kiểm tra vòng lặp khi di chuyển trang cũng vậy.
- SQLite coi hai giá trị null là khác nhau, nên trang gốc cần index duy nhất riêng.
- `INSERT ... SELECT` trong audit và revision theo đúng thứ tự cột của bảng.
- `/:kind/order` đăng ký trước `/:kind/:id`, nếu không sẽ bị route kia nhận.
- Ghi nhật ký và gọi deploy không bao giờ ném lỗi, vì nội dung đã lưu rồi.
- Log chỉ ghi nguyên nhân trong cùng. Lớp bọc của database lặp lại câu lệnh kèm giá trị, có thể là tin nhắn của khách.
- Giới hạn tần suất gộp IPv6 theo `/64`, vì một khách thường có cả dải đó.
- CORS chỉ giấu câu trả lời. API công khai vẫn phải tự từ chối Origin lạ.
- `Referrer-Policy: no-referrer` làm vài trình duyệt gửi `Origin: null`, nên admin không dùng giá trị đó.
- CSP của admin cho `style` inline, vì trình soạn thảo cần.
- `compatibility_date` là ngày mới nhất mà cả Wrangler và môi trường test hỗ trợ.
- `run_worker_first` bật cho mọi đường dẫn, vì file thiếu dưới `/assets` trả về trang admin và vẫn cần header bảo mật.
- Rate limit của Cloudflare đếm trong bộ nhớ, nên tấn công không tạo lượt ghi D1.
- Wrangler không chạy nếu thiếu thư mục assets, nên `ensure-assets.mjs` tạo sẵn.

## Nội dung và xuất bản

- `staleLocale` chỉ bật khi một ngôn ngữ đổi còn ngôn ngữ kia thì không. Điền vào chỗ trống không làm bên kia lỗi thời.
- Lưu liên tiếp trong thời gian ngắn dùng chung một revision, để tự lưu không đẩy hết lịch sử.
- Khôi phục từ thùng rác luôn trả về bản nháp private, để không có gì tự công khai lại.
- Trang con của một trang private không bao giờ được liệt kê, vì hiện nó ra sẽ lộ trang cha.
- Tên file gốc không vào snapshot, vì có thể tiết lộ nhiều hơn chính file đó.
- `write.ts` chuyển trang vào thùng rác trước khi xóa. Nếu không, trang con lên gốc và trùng slug.
- Nhập nội dung lên Cloudflare chỉ chạy khi database trống.

## File và ảnh

- Server chỉ tin nội dung file, không tin tên hay kiểu do trình duyệt gửi.
- Trình duyệt vẽ lại mọi ảnh trước khi tải lên, để bỏ EXIF như nơi chụp. Server làm sạch thêm lần nữa.
- AVIF có metadata bị từ chối, vì bỏ metadata đòi viết lại mọi vị trí trong file.
- Thuộc tính của PDF, như tên tác giả, được giữ nguyên vì không gỡ chắc chắn được.
- SVG được giải mã qua `<img>`, nơi script không chạy và file ngoài không tải.
- Vài trình duyệt báo SVG không có cỡ là 0, và trả PNG khi không ghi được WebP.
- Ảnh cắt được lưu ở chất lượng đầy đủ, vì bước tải lên sẽ nén.
- Khung cắt tự gắn sự kiện `wheel`, vì của React là passive nên hộp thoại sẽ cuộn theo. Chụm trên trackpad đến dưới dạng `wheel` kèm `ctrlKey`.
- `tabIndex=-1` ở ô ảnh giúp bấm vào là nhận được thao tác dán.

## Dịch tự động

- Chữ trong dòng được đổi thành thẻ đánh số. Mỗi thẻ phải quay lại đúng một lần, nếu không thì dịch từng mảnh để không mất liên kết hay code.
- Model trả lời theo JSON schema, mỗi đoạn một khóa, để không đoạn nào bị lệch hay mất.
- Bộ nhớ dịch ghi theo bản ghi, trường và ngôn ngữ, chỉ lưu mã băm. Không có ghi nhớ thì hỏi trước khi thay chữ, vì có thể là chữ viết tay.
- Chỉ ngôn ngữ được dịch bị ghi lại, để thay đổi khác trong lúc chờ không bị mất.

## Lượt truy cập

- Trang công khai và admin khác tên miền, nên trang công khai không thấy phiên đăng nhập. Admin mở `/owner/` một lần mỗi phiên để đánh dấu trình duyệt.
- Dấu được lưu ở admin trước khi rời trang, để quay lại không lặp vô hạn. Kiểm tra lỗi chỉ nhớ trong tab đó.
- `/owner/` chỉ nhận một con số từ địa chỉ và chỉ quay về admin đã ghi khi build, để liên kết lạ không dẫn đi nơi khác.
- Đường dẫn do trình duyệt gửi có thể bịa, nên mỗi ngày đếm riêng tối đa 200 trang và 20.000 lượt xem.
- API luôn trả 204, để không cho biết lượt nào được tính. Trình duyệt tự động bị coi là bot.
- `visit_days` không bao giờ bị xóa, vì tổng là tổng của bảng này.
- File chạy ở trình duyệt không import giá trị từ contract, vì sẽ kéo cả Zod vào mọi trang.

## Trang công khai

- CSP cấm style inline. Màu từ nội dung nằm ở `theme.css`, màu code là tên class.
- Script chọn theme và script chuyển trang nằm inline ở đầu trang, có mã băm trong CSP. Đặt trong stylesheet thì Chrome hay thấy quá trễ và bỏ hiệu ứng.
- Khóa trong `localStorage` có tiền tố `portfolio-`, vì mọi dự án trên cùng `github.io` dùng chung kho này.
- Theme mặc định là sáng, cố ý không theo cài đặt của máy.
- Tên ở đầu trang được vẽ hai lần chồng khít, bản thứ hai nằm trong ảnh, nên chữ đổi màu đúng ở mép ảnh. Hằng số trong `name.ts` phải khớp `Hero.astro`.
- Tên chỉ được đi qua áo, không qua mặt hay cổ. Trong ảnh chân dung 2:3, cổ áo kết thúc ở 48% chiều cao.
- Logo là hình vẽ của chữ P và H, không theo tên trong cài đặt.
- Nội dung không bị CSS ẩn đi. Hiệu ứng chỉ ẩn phần tử ngay trước khi nó vào màn hình, nên lỗi script không làm mất nội dung.
- `bands.ts` không cho hai mảng màu đứng cạnh nhau, vì chủ trang tự đổi thứ tự mục.
- Ảnh tạm trong khung phóng to là canvas. Thẻ `<img>` thứ hai cùng địa chỉ sẽ tải lại và để trống khi mạng lỗi.
- `showDialog` đo thanh cuộn rồi bù lề, vì `scrollbar-gutter` để hở một dải hoặc làm trang xê dịch.
- Turnstile chỉ tải khi khách bắt đầu dùng form. Mỗi token dùng một lần.
- Thời gian tính cả tháng đầu và tháng cuối, giống LinkedIn. Múi giờ cố định để kết quả build không đổi theo máy.
- Lỗi snapshot chỉ nêu tên trường, vì log build là công khai.
- CV luôn đen trên trắng vì là trang giấy. Đây là trang duy nhất có cỡ chữ riêng.
- Pagefind cần `wasm-unsafe-eval`. Kết quả tìm kiếm được chèn dạng chữ, trừ thẻ `<mark>`.
- `serve.ts` tự phục vụ bản build, vì lệnh của Astro có thể tự chuyển xuống nền.

## Admin

- Nhật ký chỉnh sửa tạm nằm trong `sessionStorage`, sống qua lần đăng nhập lại và không rời tab. Đăng xuất thì xóa hết.
- Bản tạm giữ `version` lúc bắt đầu, nên bản cũ gây xung đột thay vì ghi đè.
- Trình soạn thảo tự thêm dòng trống sau code hoặc ảnh cuối bài. Dòng đó bị bỏ khi lưu, nếu không một cú bấm cũng thành chỉnh sửa.
- `theme.js` là file riêng vì CSP cấm script inline. Vite không nhúng asset vì sẽ cần `data:`.
- `Enter` trong ô thẻ kiểm tra bộ gõ tiếng Việt đang ghép chữ.
- Ô nhập trên màn hình cảm ứng cao 44 px và chữ 16 px, để iOS không tự phóng to.

## Quy trình

- Bản xem thử theo nhánh của Cloudflare bị tắt, vì sẽ dùng chung database thật.
- `deploy-site.yml` do Worker gọi khi xuất bản. Lần build mới chờ lần đang chạy.
- Bộ luật viết bằng JavaScript thuần, để hook chạy được với Node cũ hơn 24.
- `private-data` bỏ qua số `+84 900...` và tên miền `example.*`, dành cho dữ liệu mẫu.

## Thư viện mới

Ghi tên thư viện trong dấu `` ` `` và lý do cần nó.
