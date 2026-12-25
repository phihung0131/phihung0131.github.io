# Cấu trúc

| Thư mục | Chứa gì | Được dùng |
|---|---|---|
| `backend/contract` | Schema Zod và kiểu dữ liệu chung | Chỉ `zod` |
| `backend` | API, đăng nhập, lưu trữ | `@portfolio/contract` |
| `frontend/admin` | Ứng dụng chỉnh sửa | `@portfolio/contract` |
| `frontend/site` | Trang công khai | `@portfolio/contract` |
| `tools/rules` | Bộ kiểm tra luật | Không phụ thuộc phần nào |

- Đổi dữ liệu trao đổi giữa các phần thì sửa contract trước, rồi mới sửa từng phần.
- Code chạy thật trong `src/` không import từ `test`, `mock`, `fixtures`, `seed`.
- Gom file theo tính năng, không gom theo loại file.
- Một file một mục đích. Quá giới hạn dòng thì tách theo mục đích, không tách cho đủ số.

Chặn bởi: `boundaries`, `file-size`, `file-name`, `feature-owner`.
