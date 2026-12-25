import { appIcon } from '../lib/app-icon';

export const GET = () => new Response(appIcon(), { headers: { 'Content-Type': 'image/svg+xml' } });
