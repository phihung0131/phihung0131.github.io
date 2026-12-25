import { preview } from 'astro';

/** Serves the build in this process. The Astro command may move itself to the background instead. */
const PORT = 4322;
const server = await preview({ server: { port: PORT }, logLevel: 'error' });
if (server.port !== PORT) {
  await server.stop();
  throw new Error(`Port ${PORT} is in use`);
}
