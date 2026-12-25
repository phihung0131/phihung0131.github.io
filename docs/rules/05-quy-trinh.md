# Quy trình và các lớp chặn

| Lớp | Lúc nào | Chặn gì |
|---|---|---|
| Hook của Claude Code | Ngay sau mỗi lần sửa file | Báo vi phạm để AI sửa liền |
| Hook của Claude Code | Khi AI định kết thúc | Bắt sửa nốt vi phạm |
| Hook của Claude Code | Trước mỗi lệnh | Cấm `--no-verify`, `push --force`. Sửa file luật phải được chủ dự án đồng ý |
| `.githooks/pre-commit` | Khi commit, với mọi người và mọi AI | Luật dự án và Biome |
| `.githooks/pre-push` | Khi push | Kiểu dữ liệu và test |
| GitHub Actions | Mỗi lần push và pull request | Toàn bộ luật, test, kiểm tra trên trình duyệt |
| Deploy trang công khai | Trước khi build | Toàn bộ luật |

- Hook Git tự cài khi chạy `pnpm install`.
- Kiểm tra bằng tay: `pnpm rules`. Kiểm tra bộ luật: `pnpm rules:test`.
- Gỡ comment lỡ viết: `node tools/rules/check.mjs --remove-comments <đường dẫn>`.
- Mỗi luật là một hàm trong `tools/rules`. Thêm hoặc đổi luật phải kèm test trong `tools/rules/check.test.mjs`.
- Dùng Node 24. Chỉ dừng tiến trình do mình mở.
- Đổi database thì chạy migration trước khi deploy Worker. `pnpm deploy:worker` làm đúng thứ tự này.
