import { auth } from "@/auth";
import { isHostedPlanEnabled, prisma } from "@metalbasket/db";

type Ctx = { params: Promise<{ id: string }> };

/** Password rotation — refused while HOSTED_PLAN_ENABLED is false. No password UI yet. */
export async function PUT(request: Request, ctx: Ctx) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await isHostedPlanEnabled())) {
    return Response.json(
      { error: "Hosted plan is disabled (HOSTED_PLAN_ENABLED=false)." },
      { status: 403 },
    );
  }
  const { id } = await ctx.params;
  const account = await prisma.tradingAccount.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!account) return Response.json({ error: "Not found" }, { status: 404 });
  // Body would include password when the plan is legally enabled.
  await request.json().catch(() => ({}));
  return Response.json(
    { error: "Password rotation is not enabled in this build." },
    { status: 501 },
  );
}
