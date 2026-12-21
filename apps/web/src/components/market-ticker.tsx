"use client";

import { useEffect, useState } from "react";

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

export function MarketTicker({ compact = false }: { compact?: boolean }) {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/market/quotes", { cache: "no-store" });
        if (!response.ok) throw new Error("unavailable");
        const body = (await response.json()) as Payload;
        if (!cancelled) {
          setPayload(body);
          setFailed(false);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 20_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const latest = payload?.quotes.reduce((current, quote) => (quote.updatedAt > current ? quote.updatedAt : current), "") ?? "";

  return (
    <div className={compact ? "border-b border-[var(--border)] px-4 py-3" : "border-b border-[var(--border)] bg-[var(--surface)]"}>
      <div className={`mx-auto flex flex-wrap items-center gap-x-6 gap-y-2 ${compact ? "" : "max-w-[1120px] px-5 py-3 sm:px-8"}`}>
        <p className="text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">Live spot</p>
        {payload?.quotes.map((quote) => (
          <p key={quote.symbol} className="text-sm">
            <span className="text-[var(--text-muted)]">{quote.name} </span>
            <span className="font-medium tabular-nums">{quote.symbol}</span>
            <span className="ml-2 tabular-nums">${formatPrice(quote.symbol, quote.price)}</span>
          </p>
        ))}
        {!payload && !failed ? <p className="text-sm text-[var(--text-muted)]">Loading prices…</p> : null}
        {failed && !payload ? <p className="text-sm text-[var(--text-muted)]">Live prices unavailable</p> : null}
        <p className="text-xs text-[var(--text-muted)] sm:ml-auto">
          {latest ? `Updated ${formatUpdated(latest)} Dubai` : "USD spot reference"}
          {latest ? " · USD spot reference, broker prices can differ" : ""}
        </p>
      </div>
    </div>
  );
}
