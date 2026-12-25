import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configure } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { vi } from 'vitest';
import { createMockApi } from '../mock/api';

const SLOW_MACHINE_TIMEOUT = 4000;
configure({ asyncUtilTimeout: SLOW_MACHINE_TIMEOUT });

type Handler = (request: Request) => Promise<Response>;

export function stubBackend(handler: Handler = createMockApi()) {
  const spy = vi.fn(handler);
  vi.stubGlobal('fetch', (path: string, init?: RequestInit) =>
    spy(new Request(new URL(path, 'http://localhost'), init)),
  );
  return spy;
}

export const refuse = (status: number, code: string, details = {}) =>
  Response.json({ error: { code, message: code, ...details } }, { status });

export function withQueries({ children }: { children: ReactNode }) {
  return createElement(
    QueryClientProvider,
    { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
    children,
  );
}
