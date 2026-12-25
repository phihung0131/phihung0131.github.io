# Bảo mật và dữ liệu

- Repo là public. Không đưa nội dung thật, thông tin cá nhân hay secret vào repo, log hoặc test.
- API mới dưới `/api/admin` phải qua lớp kiểm tra phiên và CSRF có sẵn. API công khai phải kiểm tra Origin, giới hạn kích thước và tần suất.
- Dữ liệu vào phải qua schema của contract. Kiểm tra quyền ở server, không tin giao diện.
- Cookie phiên giữ `HttpOnly`, `Secure`, `SameSite=Strict`. Không bật `DEV_LOGIN` trên Cloudflare.
- Bản nháp và trang private không được xuất hiện trong snapshot, trang tĩnh hay log.
- Bộ đếm lượt truy cập chỉ lưu con số, không lưu IP, trình duyệt hay mã nhận dạng.
- Không nới CSP. Không sửa migration đã có.
- Mỗi điểm truy cập mới có test cho trường hợp bị từ chối.

Chặn bởi: `private-data`, `migration-lock`, test của backend. Các điểm còn lại cần người đọc lại.
