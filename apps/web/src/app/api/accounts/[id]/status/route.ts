import { auth } from "@/auth";
import { loadOneAccount } from "@metalbasket/db";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Sign in required" }, { status: 401 });
  const { id } = await context.params;
  const account = await loadOneAccount({ userId: session.user.id, role: session.user.role }, id);
  if (!account) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({
    equity: account.equity,
    link: account.link,
    guardState: account.guardState,
    sampleData: account.sampleData,
  });
}
