import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { mockApi } from './mock/plugin.ts';

const backend = 'http://localhost:8787';

export default defineConfig(({ mode }) => ({
  // `vite --mode mock` answers /api from memory, so the editor runs without the backend.
  plugins: [react(), tailwindcss(), ...(mode === 'mock' ? [mockApi()] : [])],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Inlined assets would need data: in the content security policy.
  build: { assetsInlineLimit: 0 },
  server: { proxy: mode === 'mock' ? undefined : { '/api': backend } },
  test: { environment: 'jsdom', include: ['test/**/*.test.{ts,tsx}'] },
}));
