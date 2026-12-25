import { app } from './app';
import { cleanUp } from './cleanup';
import type { Env } from './env';

export default {
  fetch: app.fetch,
  scheduled: (controller, env) => cleanUp(env.DB, controller.scheduledTime),
} satisfies ExportedHandler<Env>;
