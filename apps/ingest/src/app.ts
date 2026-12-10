import Fastify, { type FastifyInstance } from "fastify";
import { registerEaRoutes } from "./routes.js";
import { captureException } from "./sentry.js";
import type { IngestStore } from "./store.js";

export function createApp(
  store?: IngestStore,
  options?: { redis?: boolean; logger?: boolean },
): FastifyInstance {
  const app = Fastify({
    logger: options?.logger
      ? {
          level: "info",
          redact: ["req.headers.authorization", 'req.headers["x-signature"]', "body.deviceSecret"],
        }
      : false,
  });
  app.get("/healthz", async () => ({ ok: true, service: "ingest" }));
  app.setErrorHandler(async (error, request, reply) => {
    if (options?.logger) {
      request.log.error({ err: error, requestId: request.id }, "request failed");
    }
    await captureException(error, { path: request.url, requestId: request.id });
    if (!reply.sent) {
      reply.code(500).send({ error: "Internal error" });
    }
  });
  if (store) registerEaRoutes(app, store, options);
  return app;
}
