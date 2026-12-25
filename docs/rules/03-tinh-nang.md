# Theo dõi tính năng

`docs/FEATURES.md` là bản đồ của dự án. Mỗi tính năng một dòng, mỗi file code thuộc đúng một dòng.

| Việc | Làm gì với bảng |
|---|---|
| Sửa tính năng | Đổi cột "Cập nhật" và "Thay đổi gần nhất" của đúng dòng đó |
| Thêm tính năng | Thêm một dòng cuối bảng, mã `F` kế tiếp |
| Thêm, đổi tên, xóa file | Sửa cột "Code" hoặc "Test" của dòng chứa file |
| Gỡ tính năng | Giữ dòng, ghi "Đã gỡ" và bỏ đường dẫn |
| Sửa phần nền (mã `N`) | Không bắt buộc cập nhật dòng. Thêm file mới vào phần nền thì bắt buộc |

- Mã không bao giờ dùng lại. Dòng không bao giờ bị xóa hay đảo chỗ.
- "Thay đổi gần nhất" là một câu ngắn nói người dùng thấy gì khác. Bản cũ xem bằng `git log -p docs/FEATURES.md`.
- Khi nhiều đường dẫn cùng khớp một file, đường dẫn dài hơn thắng.

Chặn bởi: `feature-owner`, `feature-row-lock`, `feature-table`.
