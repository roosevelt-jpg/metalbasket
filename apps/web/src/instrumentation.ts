export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { initWebSentry } = await import("./lib/sentry");
    await initWebSentry();
  }
}
