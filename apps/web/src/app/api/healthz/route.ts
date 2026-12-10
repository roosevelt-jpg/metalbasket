import { prisma } from "@metalbasket/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ ok: true, hostedPlanEnabled: false });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
