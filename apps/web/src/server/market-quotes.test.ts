import { describe, expect, it } from "vitest";
import { clearMarketQuoteCache, loadMarketQuotes, parseGoldApiQuote } from "./market-quotes";

describe("market quotes", () => {
  it("accepts a live gold-api payload", () => {
    const quote = parseGoldApiQuote(
      { symbol: "XAU", price: 3624.56, currency: "USD", updatedAt: "2026-12-21T17:20:34Z" },
      { symbol: "XAUUSD", name: "Gold", metal: "XAU" },
    );
    expect(quote.price).toBe(3624.56);
    expect(quote.symbol).toBe("XAUUSD");
  });

  it("rejects a missing or non-positive price", () => {
    expect(() =>
      parseGoldApiQuote(
        { symbol: "XAG", price: 0, currency: "USD", updatedAt: "2026-12-21T17:20:34Z" },
        { symbol: "XAGUSD", name: "Silver", metal: "XAG" },
      ),
    ).toThrow(/price/);
  });

  it("loads both metals from the feed", async () => {
    clearMarketQuoteCache();
    const fetcher: typeof fetch = async (input) => {
      const url = String(input);
      const metal = url.endsWith("/XAU") ? "XAU" : "XAG";
      return new Response(
        JSON.stringify({
          symbol: metal,
          price: metal === "XAU" ? 3600 : 42,
          currency: "USD",
          updatedAt: "2026-12-21T17:20:34Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };
    const result = await loadMarketQuotes(fetcher, Date.parse("2026-12-21T17:21:00Z"));
    expect(result.quotes.map((quote) => quote.symbol)).toEqual(["XAUUSD", "XAGUSD"]);
  });

  it("fetches again after the short cache window", async () => {
    clearMarketQuoteCache();
    let calls = 0;
    const fetcher: typeof fetch = async (input) => {
      calls += 1;
      const metal = String(input).endsWith("/XAU") ? "XAU" : "XAG";
      return new Response(
        JSON.stringify({
          symbol: metal,
          price: metal === "XAU" ? 3600 + calls : 42,
          currency: "USD",
          updatedAt: "2026-12-21T17:20:34Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };
    const start = Date.parse("2026-12-21T17:21:00Z");
    await loadMarketQuotes(fetcher, start);
    await loadMarketQuotes(fetcher, start + 1_000);
    expect(calls).toBe(2);
    await loadMarketQuotes(fetcher, start + 5_000);
    expect(calls).toBe(4);
  });
});
