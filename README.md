# Portfolio

A bilingual (Vietnamese and English) portfolio with a Confluence-like blog. The public site is static HTML on GitHub Pages. The API, sign-in, storage and editing app run on Cloudflare Free.

| Folder | Contents |
|---|---|
| [`frontend/site`](frontend/site) | Public site: Astro |
| [`frontend/admin`](frontend/admin) | Editing app: React |
| [`backend`](backend) | API: Hono on Cloudflare Workers, D1, KV |
| [`backend/contract`](backend/contract) | Schemas and types shared by all parts |

- [Rules and working order](AGENTS.md) (Vietnamese). Read this first
- [Feature map](docs/FEATURES.md) (Vietnamese)
- [Decisions](docs/DECISIONS.md) (Vietnamese)
- [Architecture](docs/ARCHITECTURE.md)
- [Setup and operation](docs/SETUP.md) (Vietnamese)

Content is never stored in this repository.

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test
```
