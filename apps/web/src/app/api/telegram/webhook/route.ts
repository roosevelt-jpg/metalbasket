import { handleTelegramUpdate, verifyTelegramWebhookSecret } from "@metalbasket/db";

export async function POST(request: Request) {
  if (!verifyTelegramWebhookSecret(request.headers.get("x-telegram-bot-api-secret-token"))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const update = (await request.json()) as {
    message?: {
      text?: string;
      chat?: { id?: number | string };
      from?: { username?: string };
    };
    chat_member?: {
      chat?: { id?: number | string };
      new_chat_member?: {
        status?: string;
        user?: { id?: number | string; username?: string };
      };
    };
  };
  const result = await handleTelegramUpdate(update);
  return Response.json({ ok: true, ...result });
}
