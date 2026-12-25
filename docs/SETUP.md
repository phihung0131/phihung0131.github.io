# Đưa lên mạng

Làm một lần, theo đúng thứ tự. Cần Node 24 và pnpm.

## 1. Cloudflare

```sh
pnpm install
cd backend
pnpm exec wrangler login
pnpm exec wrangler d1 create portfolio
pnpm exec wrangler kv namespace create MEDIA
```

Điền hai id vừa nhận vào `backend/wrangler.jsonc`, cùng với:

| Biến | Giá trị |
|---|---|
| `ADMIN_ORIGIN` | `https://portfolio.<tên-subdomain>.workers.dev` |
| `SITE_ORIGIN` | `https://<tên-github>.github.io` |
| `GITHUB_REPO` | `<tên-github>/<tên-repo>` |

## 2. Google OAuth

Tại [Google Cloud Console](https://console.cloud.google.com/auth/clients), tạo OAuth client loại **Web application**.

- Authorized redirect URI: `<ADMIN_ORIGIN>/api/auth/google/callback`
- Phạm vi chỉ cần `openid` và `email`.

## 3. Turnstile

Tại Cloudflare Dashboard, mục Turnstile, tạo widget cho hostname `<tên-github>.github.io`. Giữ lại site key và secret key.

## 4. Secret của Worker

Wrangler hỏi giá trị sau mỗi lệnh, nên giá trị không nằm trong lịch sử terminal.

```sh
pnpm exec wrangler secret put ADMIN_EMAILS
pnpm exec wrangler secret put GOOGLE_CLIENT_ID
pnpm exec wrangler secret put GOOGLE_CLIENT_SECRET
pnpm exec wrangler secret put TURNSTILE_SECRET
pnpm exec wrangler secret put BUILD_TOKEN     # tạo bằng: openssl rand -hex 32
pnpm exec wrangler secret put GITHUB_TOKEN
```

`GITHUB_TOKEN` là fine-grained token, chỉ chọn repo này, quyền **Actions: Read and write**.

Không bao giờ đặt `DEV_LOGIN` trên Cloudflare.

## 5. GitHub

Tạo repo public. Với tên `<tên-github>.github.io`, site nằm ở gốc domain và `BASE_PATH` là `/`. Với tên khác, `BASE_PATH` là `/<tên-repo>/`.

- Settings > Pages > Source: **GitHub Actions**
- Settings > Secrets and variables > Actions:
  - Secret: `BUILD_TOKEN`, giống giá trị ở bước 4
  - Variables: `API_URL` (bằng `ADMIN_ORIGIN`), `SITE_URL` (bằng `SITE_ORIGIN`), `BASE_PATH`, `TURNSTILE_SITE_KEY`, và `ANALYTICS_TOKEN` nếu dùng Cloudflare Web Analytics

## 6. Chạy

```sh
pnpm --filter @portfolio/backend db:migrate:remote
pnpm deploy:worker
git push
```

Nếu đã soạn sẵn hồ sơ trong `.local/profile`, nhập vào sau khi chạy `db:migrate:remote` và `deploy:worker`:

```sh
pnpm --filter @portfolio/backend content:import:remote
```

Lệnh này từ chối chạy nếu database trên Cloudflare đã có nội dung, và không bao giờ xóa dữ liệu ở đó.

Mở `ADMIN_ORIGIN`, đăng nhập và publish. Site được build lại sau mỗi lần publish.

## 7. Tự deploy Worker

Tại Cloudflare Dashboard, mở Worker `portfolio`, Settings > Builds, kết nối repo với nhánh `main`:

| Ô | Giá trị |
|---|---|
| Build command | `pnpm lint && pnpm --filter @portfolio/backend --filter @portfolio/admin typecheck && pnpm --filter @portfolio/backend --filter @portfolio/admin test` |
| Deploy command | `pnpm deploy:worker` |
| Preview builds | Tắt, vì bản xem thử dùng chung database thật |

Ứng dụng **Cloudflare Workers and Pages** trên GitHub phải có quyền vào repo này.

# Chạy trên máy

```sh
cp backend/.dev.vars.example backend/.dev.vars   # rồi điền BUILD_TOKEN
pnpm --filter @portfolio/backend db:seed:local   # dữ liệu mẫu, thay toàn bộ dữ liệu local
pnpm --filter @portfolio/backend content:import:local  # hoặc: hồ sơ thật trong .local/profile
pnpm --filter @portfolio/backend dev             # API, cổng 8787
pnpm --filter @portfolio/admin dev               # admin, cổng 5173
```

Trong `backend/.dev.vars`: `BUILD_TOKEN` dài ít nhất 32 ký tự, `ADMIN_EMAILS` cách nhau bằng dấu phẩy và địa chỉ đầu tiên dùng cho đăng nhập local, `TURNSTILE_SECRET` là khóa thử công khai của Cloudflare, `GITHUB_TOKEN` để trống thì không gọi deploy.

Site công khai với dữ liệu mẫu: `SITE_FIXTURE=1 pnpm --filter @portfolio/site dev`, cổng 4321.

# Vận hành

- **Backup:** tải file JSON trong admin. File không gồm ảnh. D1 Free cũng cho khôi phục về thời điểm trong 7 ngày gần nhất bằng `wrangler d1 time-travel`.
- **Lộ secret:** đặt lại bằng `wrangler secret put`. `BUILD_TOKEN` phải đổi ở cả GitHub.
- **Nghi bị xâm nhập:** thu hồi các phiên trong admin, đổi secret Google, xem nhật ký thao tác.
- **Tài khoản:** bật xác thực hai lớp cho Google, GitHub và Cloudflare.
