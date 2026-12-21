import { loadMarketQuotes } from "@/server/market-quotes";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const quotes = await loadMarketQuotes();
    return Response.json(quotes, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Live prices are unavailable." }, { status: 503 });
  }
}
