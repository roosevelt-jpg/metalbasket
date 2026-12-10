import { auth } from "@/auth";
import { generateTelegramLinkAction, unlinkTelegramAction } from "@/server/telegram-actions";
import {
  createTelegramLinkCode,
  prisma,
  telegramBotConfigured,
  telegramBotUsername,
} from "@metalbasket/db";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function TelegramPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  let user = await prisma.user.findUniqueOrThrow({ where: { id: session.user.id } });
  if (!user.telegramChatId && (!user.telegramLinkCode || !user.telegramLinkExpiresAt || user.telegramLinkExpiresAt < new Date())) {
    await createTelegramLinkCode(session.user.id);
    user = await prisma.user.findUniqueOrThrow({ where: { id: session.user.id } });
  }
  const deepLink = user.telegramLinkCode
    ? `https://t.me/${telegramBotUsername()}?start=${user.telegramLinkCode}`
    : null;
  const configured = telegramBotConfigured();

  return (
    <main className="px-4 py-6">
      <p className="text-sm text-[var(--text-muted)]">
        <Link href="/app/notifications">← Notifications</Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">Telegram alerts</h1>
      <p className="mt-2 max-w-xl text-sm text-[var(--text-muted)]">
        Subscribe to the MetalBasket bot for live scalp updates: signals, basket opens/closes, fills, and safety
        guards. This is not investment advice. Sample or hypothetical results are labelled in the app.
      </p>

      <section className="mt-6 max-w-xl rounded-[10px] border border-[var(--border)] p-4 text-sm">
        <p className="font-medium">Bot status</p>
        <p className="mt-1 text-[var(--text-muted)]">
          @{telegramBotUsername()} · API token {configured ? "configured" : "not set (dry-run / console only)"}
        </p>
        {user.telegramChatId ? (
          <>
            <p className="mt-3">
              Linked{user.telegramUsername ? ` as @${user.telegramUsername}` : ""} · chat {user.telegramChatId}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Linked at {user.telegramLinkedAt?.toISOString() ?? "—"}. Toggle which event types go to Telegram under{" "}
              <Link href="/app/notifications">Notifications</Link>.
            </p>
            <form action={unlinkTelegramAction} className="mt-4">
              <button type="submit" className="min-h-11 rounded-[10px] border border-[var(--border)] px-4">
                Unlink Telegram
              </button>
            </form>
          </>
        ) : (
          <>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Open the bot with the button below (starts with your one-time code).</li>
              <li>Tap Start in Telegram.</li>
              <li>Return here — status updates when the webhook confirms the link.</li>
            </ol>
            {deepLink ? (
              <p className="mt-4">
                <a
                  href={deepLink}
                  className="inline-flex min-h-11 items-center rounded-[10px] bg-[var(--primary,#2a6f97)] px-4 text-[var(--on-primary,#fff)] no-underline"
                  rel="noreferrer"
                >
                  Open Telegram and subscribe
                </a>
              </p>
            ) : null}
            <form action={generateTelegramLinkAction} className="mt-3">
              <button type="submit" className="min-h-11 rounded-[10px] border border-[var(--border)] px-4">
                Refresh link code
              </button>
            </form>
            {!configured ? (
              <p className="mt-3 text-xs text-[var(--text-muted)]">
                Set <code>TELEGRAM_BOT_TOKEN</code> and <code>TELEGRAM_BOT_USERNAME</code> from{" "}
                <a href="https://t.me/BotFather">@BotFather</a>, then point the webhook to{" "}
                <code>/api/telegram/webhook</code>. See <code>docs/TELEGRAM.md</code>.
              </p>
            ) : null}
          </>
        )}
      </section>
    </main>
  );
}
