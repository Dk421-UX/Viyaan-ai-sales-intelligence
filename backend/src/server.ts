import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { seedDefaultUser } from "./utils/seed.js";

const app = createApp();

app.listen(env.API_PORT, async () => {
  logger.info({ port: env.API_PORT }, "Viyaan AI backend API started");
  if (env.SEED_DEFAULT_USER) {
    await seedDefaultUser();
  }
});
