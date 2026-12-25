import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';
import { vi } from 'vitest';
import { createMockApi } from '../mock/api';

type Handler = (request: Request) => Promise<Response>;

/** Answers every fetch from a fresh mock backend, or from the given handler. */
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
  return createElement(QueryClientProvider, { client: new QueryClient() }, children);
}
