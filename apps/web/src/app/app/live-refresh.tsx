"use client";

import { useEffect, useState } from "react";

export function LiveRefresh({ accountId, initialEquity }: { accountId: string; initialEquity: string | null }) {
  const [equity, setEquity] = useState(initialEquity);
  const [mode, setMode] = useState<"live" | "reconnecting">("live");

  useEffect(() => {
    const source = new EventSource(`/api/stream/accounts/${accountId}`);
    source.onmessage = (event) => {
      const payload = JSON.parse(event.data) as { equity?: string | null };
      if (payload.equity) setEquity(payload.equity);
      setMode("live");
    };
    source.onerror = () => setMode("reconnecting");
    const poll = window.setInterval(async () => {
      if (source.readyState === EventSource.OPEN) return;
      const response = await fetch(`/api/accounts/${accountId}/status`);
      if (!response.ok) return;
      const payload = (await response.json()) as { equity?: string | null };
      if (payload.equity) setEquity(payload.equity);
    }, 10_000);
    return () => {
      source.close();
      window.clearInterval(poll);
    };
  }, [accountId]);

  return (
    <span className="text-xs text-[var(--text-muted)]">
      {mode === "reconnecting" ? "Reconnecting" : "Live"} · {equity ?? "—"}
    </span>
  );
}
