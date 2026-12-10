import { createApp } from "./app.js";

const port = Number(process.env.INGEST_PORT ?? 4000);
const app = createApp();

app
  .listen({ port, host: "127.0.0.1" })
  .then((address) => {
    app.log.info({ address }, "ingest listening");
  })
  .catch((error: unknown) => {
    app.log.error(error);
    process.exit(1);
  });
