import type { IncomingMessage } from 'node:http';
import type { Plugin } from 'vite';
import type { createMockApi } from './api';

async function toRequest(incoming: IncomingMessage): Promise<Request> {
  const chunks: Buffer[] = [];
  for await (const chunk of incoming) chunks.push(chunk);
  const method = incoming.method ?? 'GET';
  return new Request(`http://localhost${incoming.url}`, {
    method,
    headers: Object.entries(incoming.headers).map(([key, value]) => [key, String(value)]),
    body: method === 'GET' ? undefined : Buffer.concat(chunks),
  });
}

/** Serves the mock from the development server, so nothing of it can reach the build. */
export const mockApi = (): Plugin => ({
  name: 'mock-api',
  configureServer(server) {
    // Loaded through Vite, because Node cannot resolve the contract's TypeScript imports.
    const handler = async () => {
      const mock = await server.ssrLoadModule('/mock/api.ts');
      return (mock.createMockApi as typeof createMockApi)();
    };
    let handle: ReturnType<typeof handler> | undefined;
    server.middlewares.use('/api', async (incoming, outgoing) => {
      incoming.url = incoming.originalUrl;
      handle ??= handler();
      const response = await (await handle)(await toRequest(incoming));
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
    });
  },
});
