export type MarketQuote = {
  symbol: "XAUUSD" | "XAGUSD";
  name: "Gold" | "Silver";
  price: number;
  currency: "USD";
  updatedAt: string;
};

export type MarketQuotes = {
  source: "gold-api.com";
  fetchedAt: string;
  quotes: MarketQuote[];
};

const FEEDS = [
  { symbol: "XAUUSD", name: "Gold", metal: "XAU" },
  { symbol: "XAGUSD", name: "Silver", metal: "XAG" },
] as const;

const CACHE_MS = 15_000;

let cache: { at: number; value: MarketQuotes } | null = null;

export function parseGoldApiQuote(
  payload: unknown,
  expected: { symbol: MarketQuote["symbol"]; name: MarketQuote["name"]; metal: string },
): MarketQuote {
  if (!payload || typeof payload !== "object") throw new Error("Quote payload is missing.");
  const row = payload as { symbol?: unknown; price?: unknown; currency?: unknown; updatedAt?: unknown };
  if (row.symbol !== expected.metal) throw new Error("Quote symbol does not match.");
  if (row.currency !== "USD") throw new Error("Quote currency is not USD.");
  const price = typeof row.price === "number" ? row.price : Number(row.price);
  if (!Number.isFinite(price) || price <= 0) throw new Error("Quote price is not usable.");
  const updatedAt = typeof row.updatedAt === "string" ? row.updatedAt : "";
  if (!updatedAt || Number.isNaN(Date.parse(updatedAt))) throw new Error("Quote time is missing.");
  return {
    symbol: expected.symbol,
    name: expected.name,
    price,
    currency: "USD",
    updatedAt,
  };
}

async function fetchQuote(
  feed: (typeof FEEDS)[number],
  fetcher: typeof fetch,
): Promise<MarketQuote> {
  const response = await fetcher(`https://api.gold-api.com/price/${feed.metal}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Quote feed returned ${response.status}.`);
  return parseGoldApiQuote(await response.json(), feed);
}

export async function loadMarketQuotes(fetcher: typeof fetch = fetch, now = Date.now()): Promise<MarketQuotes> {
  if (cache && now - cache.at < CACHE_MS) return cache.value;
  const quotes = await Promise.all(FEEDS.map((feed) => fetchQuote(feed, fetcher)));
  const value = { source: "gold-api.com" as const, fetchedAt: new Date(now).toISOString(), quotes };
  cache = { at: now, value };
  return value;
}

export function clearMarketQuoteCache() {
  cache = null;
}
