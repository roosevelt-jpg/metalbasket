import Fastify, { type FastifyInstance } from "fastify";
import { registerAgentRoutes } from "./routes.js";

export function createOrchestratorApp(options?: { logger?: boolean }): FastifyInstance {
  const app = Fastify({
    logger: options?.logger
      ? {
          level: "info",
          redact: [
            "req.headers.authorization",
            'req.headers["x-agent-token"]',
            "body.password",
            "credentialEnvelope",
          ],
        }
      : false,
  });

  app.get("/healthz", async () => ({
    ok: true,
    service: "orchestrator",
    hostedPlanEnabled: false,
  }));

  app.setErrorHandler(async (error, _request, reply) => {
    const err = error as Error & { statusCode?: number };
    const status = err.statusCode ?? 500;
    if (!reply.sent) {
      reply.code(status).send({
        error: status >= 500 ? "Internal error" : err.message,
      });
    }
  });

  registerAgentRoutes(app);
  return app;
}
