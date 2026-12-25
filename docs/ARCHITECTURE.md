# Architecture

## Parts

| Folder | Runs on | Purpose |
|---|---|---|
| `backend/contract` | build time and Worker | Zod schemas and types shared by all parts |
| `backend` | Cloudflare Worker, D1, KV | API, sign-in, storage. Also serves the built admin app as static assets |
| `frontend/admin` | same origin as the Worker | Editing |
| `frontend/site` | GitHub Pages | Public site. Static HTML in `/vi/` and `/en/` |

The site build downloads one snapshot of published content, plus its media, and writes plain files.
A visitor never needs the API to read the site. Only the contact form and the visit counter call it.

## Rules

- No personal data, content, URL or secret in source code. Content comes from the API. Configuration comes from environment variables.
- The repository is public. Private pages, drafts and the portrait never enter it, the site output or CI logs.
- Entries and pages keep a working copy and a published copy. Saving changes the working copy. Publishing copies it.
- Publishing fails with `translation_missing` when a language is missing, and with `translation_stale` when only one language changed since the last publish and the author has not confirmed the other.
- `staleLocale` is computed by the server from the working copy: if a save changes localized values in one language only, the other becomes stale. Changing it, or `translationConfirmed`, clears the flag. A first draft with one language only is reported as missing, not stale.
- A page is public only if it and all its ancestors are public and published. Setting a page to private takes effect in the next snapshot, and always triggers a deploy.
- Writes carry `version`. A mismatch returns 409 `version_conflict` and changes nothing.

## API

JSON everywhere except uploads. Errors use `ApiError`. Lists return arrays.

### Public

| Method and path | Notes |
|---|---|
| `POST /api/public/contact` | `contactMessageSchema`. Turnstile, rate limit, CORS for `SITE_ORIGIN` only. 204 |
| `POST /api/public/visits` | `visitSchema`. Rate limit, CORS for `SITE_ORIGIN` only, no visitor data stored. Always 204 when valid |

### Build (`Authorization: Bearer BUILD_TOKEN`)

| Method and path | Returns |
|---|---|
| `GET /api/build/snapshot` | `SiteSnapshot` |
| `GET /api/build/media/:id` | file; 404 unless the snapshot refers to it |

### Sign-in

| Method and path | Notes |
|---|---|
| `GET /api/auth/google/start` | state, nonce and PKCE; redirects to Google |
| `GET /api/auth/google/callback` | checks the verified email against `ADMIN_EMAILS`; redirects to `/` or `/login?error=denied` |
| `GET /api/auth/me` | `{ email, csrfToken, siteUrl, expiresAt }` or 401 |
| `POST /api/auth/logout` | 204 |
| `GET /api/auth/dev` | exists only when `DEV_LOGIN=true` and the request host is localhost |

### Admin (`/api/admin`, session cookie, and `X-CSRF-Token` on writes)

| Method and path | Body | Returns |
|---|---|---|
| `GET /entries/:kind` | | `EntryRecord[]`, by position. A singleton gives zero or one item |
| `POST /entries/:kind` | `{ data }` | `EntryRecord`. A second singleton gives 409 |
| `PUT /entries/:kind/:id` | `saveSchema` | `EntryRecord` |
| `POST /entries/:kind/:id/publish` | `versionSchema` | `Published<EntryRecord>` |
| `POST /entries/:kind/:id/unpublish` | `versionSchema` | `Published<EntryRecord>` |
| `PUT /entries/:kind/order` | `reorderSchema` | `EntryRecord[]` |
| `DELETE /entries/:kind/:id` | | 204 |
| `GET /pages` | | `PageSummary[]`, without trash |
| `GET /pages/trash` | | `PageSummary[]` |
| `POST /pages` | `createPageSchema` | `PageRecord`, private draft |
| `GET /pages/:id` | | `PageRecord` |
| `PUT /pages/:id` | `saveSchema` | `PageRecord` |
| `PUT /pages/:id/slug` | `{ slug, version }` | `PageRecord` |
| `PUT /pages/:id/visibility` | `{ visibility, version }` | `Published<PageRecord>` |
| `POST /pages/:id/publish`, `/unpublish` | `versionSchema` | `Published<PageRecord>` |
| `POST /pages/:id/move` | `movePageSchema` | `PageSummary[]`. A cycle gives 400 |
| `GET /pages/:id/revisions` | | `PageRevision[]`, newest first, at most 50 kept |
| `GET /pages/:id/revisions/:revisionId` | | `PageData` |
| `POST /pages/:id/restore-revision` | `{ revisionId, version }` | `PageRecord` |
| `DELETE /pages/:id` | | moves the page and its descendants to the trash. 204 |
| `POST /pages/:id/restore` | | `PageRecord`, as a private draft |
| `DELETE /pages/:id/permanent` | | only from the trash. 204 |
| `GET /media` | | `MediaRecord[]` |
| `POST /media` | multipart: `file`, optional `width`, `height`. Image metadata is removed; PDF files keep their document properties, such as the author | `MediaRecord` |
| `PUT /media/:id` | `{ alt }` | `MediaRecord` |
| `GET /media/:id/file` | | file, `Cache-Control: private` |
| `DELETE /media/:id` | | 204, or 409 `in_use` |
| `GET /messages`, `PUT /messages/:id`, `DELETE /messages/:id` | `{ read }` | `MessageRecord` |
| `GET /sessions`, `DELETE /sessions/:id` | | `SessionRecord[]`, 204 |
| `GET /audit` | | `AuditRecord[]`, latest 200 |
| `GET /backup` | | JSON download of all content, without media files, sessions or messages. Holds daily visit totals |
| `GET /visits` | | `VisitStats` |
| `POST /translate` | `translateSchema` | `TranslateReply`. Workers AI. Nothing is stored. Failure or an unusable reply gives 502 `translation_failed`; a used-up daily allowance gives 503 with the same code |
| `POST /deploy` | | `DeployState` |

## Configuration

| Name | Where | Meaning |
|---|---|---|
| `ADMIN_EMAILS` | Worker secret | comma-separated |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Worker secret | |
| `TURNSTILE_SECRET` | Worker secret | |
| `BUILD_TOKEN` | Worker secret and GitHub secret | |
| `GITHUB_TOKEN` | Worker secret | fine-grained, this repository only, Actions write |
| `GITHUB_REPO`, `GITHUB_WORKFLOW` | Worker variable | `owner/name`, `deploy-site.yml` |
| `SITE_ORIGIN`, `ADMIN_ORIGIN` | Worker variable | |
| `API_URL` | GitHub variable | used by the build and the contact form |
| `SITE_URL`, `BASE_PATH` | GitHub variable | for a user page `BASE_PATH` is `/` |
| `TURNSTILE_SITE_KEY`, `ANALYTICS_TOKEN` | GitHub variable | optional; the feature is hidden without them |
