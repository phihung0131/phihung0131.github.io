# Đọc trước khi sửa bất cứ thứ gì

Portfolio song ngữ và blog. Trang công khai là HTML tĩnh (Astro, GitHub Pages). Admin (React) và API (Hono) chạy trên Cloudflare Worker, dùng D1 và KV.

## Thứ tự làm việc bắt buộc

1. Mở [docs/FEATURES.md](docs/FEATURES.md), tìm dòng của tính năng cần sửa. Dòng đó chỉ ra đúng file code và file test.
2. Đọc [docs/rules](docs/rules) và các mục liên quan trong [docs/DECISIONS.md](docs/DECISIONS.md).
3. Sửa code và test.
4. Cập nhật **đúng dòng** của tính năng đó trong `docs/FEATURES.md`. Không đụng vào dòng khác.
5. Chạy `pnpm lint && pnpm typecheck && pnpm test`. Sửa đến khi sạch lỗi.

## Luật cứng

Máy kiểm tra những luật này. Vi phạm thì không commit được, CI đỏ và trang công khai không được deploy.

| Luật | Nội dung |
|---|---|
| `no-comments` | Không viết comment. Lý do quan trọng ghi vào `docs/DECISIONS.md` |
| `feature-owner` | Mỗi file code thuộc đúng một dòng trong `docs/FEATURES.md` |
| `feature-row-lock` | Sửa file của tính năng nào thì cập nhật dòng đó. Dòng khác không được đổi, xóa hay đảo chỗ |
| `feature-table` | Mỗi dòng đủ 7 cột, ngày hợp lệ, đường dẫn có thật |
| `boundaries` | `site`, `admin`, `backend` không import lẫn nhau, chỉ dùng chung `@portfolio/contract` |
| `file-size` | Tối đa 400 dòng mỗi file code, 700 với test và dữ liệu mẫu, 1000 với file chữ |
| `file-name` | `kebab-case`, component Astro là `PascalCase` |
| `ui-text` | Chữ hiển thị nằm trong file `strings.ts` |
| `theme-colours` | Không viết mã màu trong `.tsx` và `.astro` |
| `private-data` | Không có email, số điện thoại thật hay secret |
| `migration-lock` | Không sửa migration đã có, chỉ thêm file mới |
| `new-dependency` | Thư viện mới phải có lý do trong `docs/DECISIONS.md` |
| `focused-test` | Không để lại `.only` |

Không dùng `--no-verify`, không tắt hook, không sửa `tools/rules`, `docs/rules`, `.githooks`, `.claude` hay workflow để né luật. Muốn đổi luật thì hỏi chủ dự án trước.
