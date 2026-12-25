import { preview } from 'astro';

const PORT = 4322;
const server = await preview({ server: { port: PORT }, logLevel: 'error' });
if (server.port !== PORT) {
  await server.stop();
  throw new Error(`Port ${PORT} is in use`);
}
