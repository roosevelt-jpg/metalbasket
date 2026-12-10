import Fastify, { type FastifyInstance } from "fastify";
import { registerEaRoutes } from "./routes.js";
import type { IngestStore } from "./store.js";

export function createApp(store?: IngestStore, options?: { redis?: boolean }): FastifyInstance {
  const app = Fastify({ logger: false });
  app.get("/healthz", async () => ({ ok: true }));
  if (store) registerEaRoutes(app, store, options);
  return app;
}
