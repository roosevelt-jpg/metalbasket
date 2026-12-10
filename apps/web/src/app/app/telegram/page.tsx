import { auth } from "@/auth";
import {
  confirmJoinedGroupAction,
  generateTelegramLinkAction,
  joinSignalsGroupAction,
  unlinkTelegramAction,
} from "@/server/telegram-actions";
import {
  createTelegramLinkCode,
  prisma,
  telegramBotConfigured,
  telegramBotUsername,
  telegramSignalsGroupConfigured,
  userAccessEntitled,
} from "@metalbasket/db";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function TelegramPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; group?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const params = await searchParams;
  let user = await prisma.user.findUniqueOrThrow({ where: { id: session.user.id } });
  if (!user.telegramChatId && (!user.telegramLinkCode || !user.telegramLinkExpiresAt || user.telegramLinkExpiresAt < new Date())) {
    await createTelegramLinkCode(session.user.id);
    user = await prisma.user.findUniqueOrThrow({ where: { id: session.user.id } });
  }
  const deepLink = user.telegramLinkCode
    ? `https://t.me/${telegramBotUsername()}?start=${user.telegramLinkCode}`
    : null;
  const configured = telegramBotConfigured();
  const groupConfigured = telegramSignalsGroupConfigured();
  const access = await userAccessEntitled(session.user.id);

  return (
    <main className="px-4 py-6">
      <p className="text-sm text-[var(--text-muted)]">
        <Link href="/app/notifications">← Notifications</Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">Telegram alerts</h1>
      <p className="mt-2 max-w-xl text-sm text-[var(--text-muted)]">
        Link the bot for private scalp updates, then join the signals group from this dashboard. If your
        subscription expires you are removed from the group automatically and the bot stops opening new
        entries. This is not investment advice.
      </p>

      {params.error ? (
        <p className="mt-3 text-sm text-[var(--loss,#b42318)]">{params.error}</p>
      ) : null}
      {params.group === "invited" ? (
        <p className="mt-3 text-sm text-[var(--text-muted)]">Invite ready — open the link below or in Telegram DM.</p>
      ) : null}

      <section className="mt-6 max-w-xl rounded-[10px] border border-[var(--border)] p-4 text-sm">
        <p className="font-medium">1. Link the bot</p>
        <p className="mt-1 text-[var(--text-muted)]">
          @{telegramBotUsername()} · API token {configured ? "configured" : "not set (dry-run / console only)"}
        </p>
        {user.telegramChatId ? (
          <>
            <p className="mt-3">
              Linked{user.telegramUsername ? ` as @${user.telegramUsername}` : ""} · chat {user.telegramChatId}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Linked at {user.telegramLinkedAt?.toISOString() ?? "—"}. Toggle event types under{" "}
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
          </>
        )}
      </section>

      <section className="mt-4 max-w-xl rounded-[10px] border border-[var(--border)] p-4 text-sm">
        <p className="font-medium">2. Join the signals group</p>
        <p className="mt-1 text-[var(--text-muted)]">
          Group {groupConfigured ? "id configured" : "id not set (dry-run invites)"} · Access{" "}
          {access.entitled ? "active" : `inactive (${access.reason ?? "denied"})`}
          {access.accessExpiresAt ? ` · expires ${access.accessExpiresAt.toISOString()}` : ""}
        </p>
        {user.telegramInGroup ? (
          <p className="mt-3">
            You are in the signals group
            {user.telegramGroupJoinedAt ? ` since ${user.telegramGroupJoinedAt.toISOString()}` : ""}.
          </p>
        ) : (
          <>
            <p className="mt-3 text-[var(--text-muted)]">
              Active subscribers get a one-time invite. When access ends you are kicked and the bot pauses new
              entries (open baskets keep broker stops).
            </p>
            {user.telegramGroupInviteLink ? (
              <p className="mt-3">
                <a href={user.telegramGroupInviteLink} className="underline" rel="noreferrer">
                  Open group invite
                </a>
                {user.telegramGroupInviteExpiresAt
                  ? ` · expires ${user.telegramGroupInviteExpiresAt.toISOString()}`
                  : null}
              </p>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <form action={joinSignalsGroupAction}>
                <button
                  type="submit"
                  className="min-h-11 rounded-[10px] bg-[var(--primary,#2a6f97)] px-4 text-[var(--on-primary,#fff)] disabled:opacity-50"
                  disabled={!user.telegramChatId || !access.entitled}
                >
                  Get group invite
                </button>
              </form>
              {user.telegramGroupInviteLink ? (
                <form action={confirmJoinedGroupAction}>
                  <button type="submit" className="min-h-11 rounded-[10px] border border-[var(--border)] px-4">
                    I joined the group
                  </button>
                </form>
              ) : null}
            </div>
            {!user.telegramChatId ? (
              <p className="mt-2 text-xs text-[var(--text-muted)]">Link the bot in step 1 first.</p>
            ) : null}
            {!access.entitled ? (
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                Renew access on <Link href="/app/billing">Billing</Link> to rejoin.
              </p>
            ) : null}
          </>
        )}
        {user.telegramGroupKickedAt ? (
          <p className="mt-3 text-xs text-[var(--text-muted)]">
            Last removed from group: {user.telegramGroupKickedAt.toISOString()}
          </p>
        ) : null}
      </section>
    </main>
  );
}
