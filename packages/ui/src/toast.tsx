"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

type ToastItem = { id: number; tone: "success" | "error" | "info"; message: string };

const ToastContext = createContext<{ push: (tone: ToastItem["tone"], message: string) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((tone: ToastItem["tone"], message: string) => {
    const id = Date.now();
    setItems((current) => [...current, { id, tone, message }]);
    setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 4000);
  }, []);
  const value = useMemo(() => ({ push }), [push]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex w-[min(360px,calc(100%-32px))] flex-col gap-2 max-md:bottom-auto max-md:left-4 max-md:right-4 max-md:top-4">
        {items.map((item) => (
          <div
            key={item.id}
            role="status"
            className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm shadow-lg"
          >
            <span className="mr-2 text-xs uppercase text-[var(--text-muted)]">{item.tone}</span>
            {item.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
