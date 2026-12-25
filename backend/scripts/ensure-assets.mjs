// Wrangler refuses to start without the assets folder, which is missing until the admin app is built.
import { mkdirSync } from 'node:fs';

mkdirSync(new URL('../../frontend/admin/dist', import.meta.url), { recursive: true });
