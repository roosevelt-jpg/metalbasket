import { auth } from "@/auth";
import {
  connectHostedAccount,
  disconnectHostedAccount,
  isHostedPlanEnabled,
  loadHostedStatus,
  prisma,
} from "@metalbasket/db";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const account = await prisma.tradingAccount.findFirst({
    where: {
      id,
      ...(session.user.role === "ADMIN" || session.user.role === "SUPPORT"
        ? {}
        : { userId: session.user.id }),
    },
  });
  if (!account) return Response.json({ error: "Not found" }, { status: 404 });
  const status = await loadHostedStatus(account.id);
  return Response.json({
    ...status,
    plan: account.plan,
    login: account.mt5Login,
    server: account.mt5Server,
  });
}

export async function POST(request: Request, ctx: Ctx) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await isHostedPlanEnabled())) {
    return Response.json(
      { error: "Hosted plan is disabled (HOSTED_PLAN_ENABLED=false)." },
      { status: 403 },
    );
  }
  const { id } = await ctx.params;
  const body = (await request.json()) as {
    password?: string;
    presetName?: string;
    authorised?: boolean;
    method?: "STRIPE" | "USDT";
  };
  try {
    const result = await connectHostedAccount({
      tradingAccountId: id,
      userId: session.user.id,
      actorRole: session.user.role,
      password: body.password ?? "",
      presetName: body.presetName,
      authorised: Boolean(body.authorised),
      method: body.method === "USDT" ? "USDT" : "STRIPE",
    });
    return Response.json(result);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Connect failed" },
      { status: 400 },
    );
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => ({}))) as {
    openPositions?: "WAIT_UNTIL_FLAT" | "CLOSE_NOW";
  };
  try {
    const result = await disconnectHostedAccount({
      tradingAccountId: id,
      userId: session.user.id,
      actorRole: session.user.role,
      openPositions: body.openPositions === "CLOSE_NOW" ? "CLOSE_NOW" : "WAIT_UNTIL_FLAT",
    });
    return Response.json(result);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Disconnect failed" },
      { status: 400 },
    );
  }
}
