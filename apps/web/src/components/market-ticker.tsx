"use client";

import { useEffect, useRef, useState } from "react";

type Quote = {
  symbol: string;
  name: string;
  price: number;
  updatedAt: string;
};

type Payload = {
  quotes: Quote[];
  fetchedAt: string;
};

const REFRESH_MS = 5_000;

function formatPrice(symbol: string, price: number) {
  return price.toLocaleString("en-US", {
    minimumFractionDigits: symbol === "XAGUSD" ? 3 : 2,
    maximumFractionDigits: symbol === "XAGUSD" ? 3 : 2,
  });
}

function formatUpdated(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dubai",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

function latestUpdatedAt(quotes: Quote[]) {
  return quotes.reduce((latest, quote) => {
    if (!latest) return quote.updatedAt;
    return Date.parse(quote.updatedAt) > Date.parse(latest) ? quote.updatedAt : latest;
  }, "");
}

export function MarketTicker({ compact = false }: { compact?: boolean }) {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [moves, setMoves] = useState<Record<string, "up" | "down">>({});
  const [failed, setFailed] = useState(false);
  const payloadRef = useRef<Payload | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch(`/api/market/quotes?t=${Date.now()}`, { cache: "no-store" });
        if (!response.ok) throw new Error("unavailable");
        const body = (await response.json()) as Payload;
        if (cancelled) return;
        const current = payloadRef.current;
        if (current) {
          setMoves((existing) => {
            const next = { ...existing };
            for (const quote of body.quotes) {
              const before = current.quotes.find((item) => item.symbol === quote.symbol)?.price;
              if (before == null || before === quote.price) continue;
              next[quote.symbol] = quote.price > before ? "up" : "down";
            }
            return next;
          });
        }
        payloadRef.current = body;
        setPayload(body);
        setFailed(false);
      } catch {
        if (!cancelled) setFailed(true);
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const latest = payload ? latestUpdatedAt(payload.quotes) : "";

  return (
    <div className={compact ? "border-b border-[var(--border)] px-4 py-3" : "border-b border-[var(--border)] bg-[var(--surface)]"}>
      <div className={`mx-auto flex flex-wrap items-center gap-x-6 gap-y-2 ${compact ? "" : "max-w-[1120px] px-5 py-3 sm:px-8"}`}>
        <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--profit)]" />
          Live spot
        </p>
        {payload?.quotes.map((quote) => {
          const direction = moves[quote.symbol] ?? "flat";
          return (
            <p key={quote.symbol} className="text-sm">
              <span className="text-[var(--text-muted)]">{quote.name} </span>
              <span className="font-medium tabular-nums">{quote.symbol}</span>
              <span
                className={`ml-2 tabular-nums ${
                  direction === "up" ? "text-[var(--profit)]" : direction === "down" ? "text-[var(--loss)]" : ""
                }`}
              >
                ${formatPrice(quote.symbol, quote.price)}
              </span>
              {direction === "up" ? <span className="ml-1 text-[var(--profit)]">▲</span> : null}
              {direction === "down" ? <span className="ml-1 text-[var(--loss)]">▼</span> : null}
            </p>
          );
        })}
        {!payload && !failed ? <p className="text-sm text-[var(--text-muted)]">Loading prices…</p> : null}
        {failed && !payload ? <p className="text-sm text-[var(--text-muted)]">Live prices unavailable</p> : null}
        <p className="text-xs text-[var(--text-muted)] sm:ml-auto">
          {latest ? `Updated ${formatUpdated(latest)} Dubai` : "USD spot reference"}
          {latest ? " · refreshes every 5 seconds · USD spot reference, broker prices can differ" : ""}
        </p>
      </div>
    </div>
  );
}
