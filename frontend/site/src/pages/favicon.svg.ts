import { accents, siteInfo } from '../lib/content';
import { escapeHtml } from '../lib/text';
import { foregroundFor } from '../lib/theme';

export function GET() {
  const letter = escapeHtml(siteInfo('vi').logo.trim().charAt(0).toUpperCase());
  const color = accents.light;
  return new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${color}"/>` +
      `<text x="32" y="46" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="700" font-size="40" fill="${foregroundFor(color)}">${letter}</text></svg>`,
    { headers: { 'Content-Type': 'image/svg+xml' } },
  );
}
