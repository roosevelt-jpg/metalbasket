import { auth } from "@/auth";
import { loadOneAccount } from "@metalbasket/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return new Response("Sign in required", { status: 401 });
  const { id } = await context.params;
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream({
    async start(controller) {
      const send = async () => {
        const account = await loadOneAccount({ userId: session.user.id, role: session.user.role }, id);
        if (!account) {
          controller.enqueue(encoder.encode("event: error\ndata: {}\n\n"));
          return;
        }
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ equity: account.equity, link: account.link, guardState: account.guardState, sampleData: account.sampleData })}\n\n`));
      };
      await send();
      timer = setInterval(() => {
        void send();
      }, 10_000);
      request.signal.addEventListener("abort", () => {
        if (timer) clearInterval(timer);
        controller.close();
      });
    },
    cancel() {
      if (timer) clearInterval(timer);
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
