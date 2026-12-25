# Cách viết code

- Không viết comment ở mọi ngôn ngữ. Tên biến, hàm và test phải tự nói được ý.
- Chỉ giữ chỉ thị cho công cụ: `biome-ignore` kèm lý do, `@vite-ignore`, `/// <reference`, số phiên bản sau mã SHA của GitHub Action.
- Không dùng `any`, `@ts-ignore`, `@ts-expect-error`.
- Không để code chết, tham số thừa hay tùy chọn cho tương lai.
- Chữ hiển thị nằm ở `frontend/admin/src/strings.ts` và `frontend/site/src/i18n/strings.ts`. Trang công khai luôn đủ `vi` và `en`.
- Màu lấy từ token của theme. Mọi giao diện chạy được ở nền sáng và nền tối.
- Giao diện mới dùng lại component, cỡ chữ và lưới đang có.
- Hiệu ứng chỉ đổi `transform`, `opacity`, `clip-path`, và tắt khi máy bật giảm chuyển động.
- Định dạng và lint theo Biome: `pnpm format`.

Chặn bởi: `no-comments`, `ui-text`, `theme-colours`, Biome, TypeScript strict.
