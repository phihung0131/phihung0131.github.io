import { mkdirSync } from 'node:fs';

mkdirSync(new URL('../../frontend/admin/dist', import.meta.url), { recursive: true });
