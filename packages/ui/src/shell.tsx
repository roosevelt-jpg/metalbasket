"use client";

import { Menu } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "./cn.js";

export type ShellItem = { href: string; label: string; icon?: ReactNode };

export function AppShell({
  items,
  children,
  title = "MetalBasket",
  badge,
  mobileItems,
}: {
  items: ShellItem[];
  children: ReactNode;
  title?: string;
  badge?: string;
  mobileItems?: ShellItem[];
}) {
  const [collapsed, setCollapsed] = useState(false);
  const tabs = mobileItems ?? items.slice(0, 5);
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <div className="flex min-h-screen">
        <aside
          className={cn(
            "hidden shrink-0 border-r border-[var(--border)] bg-[var(--surface)] lg:flex lg:flex-col",
            collapsed ? "w-16" : "w-60",
          )}
        >
          <div className="flex items-center justify-between px-3 py-4">
            {collapsed ? null : <span className="font-semibold">{title}</span>}
            <button type="button" aria-label="Collapse sidebar" onClick={() => setCollapsed((value) => !value)}>
              <Menu className="h-4 w-4" />
            </button>
          </div>
          <nav className="flex flex-col gap-1 px-2">
            {items.map((item) => (
              <a key={item.href} href={item.href} className="rounded-md px-3 py-2 text-sm hover:bg-[var(--surface-2)]">
                {collapsed ? item.label.slice(0, 1) : item.label}
              </a>
            ))}
          </nav>
        </aside>
        <div className="min-w-0 flex-1 pb-16 lg:pb-0">
          <header className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
            <span className="font-semibold lg:hidden">{title}</span>
            {badge ? (
              <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-xs">{badge}</span>
            ) : (
              <span />
            )}
          </header>
          <div className="mx-auto max-w-[1280px]">{children}</div>
        </div>
      </div>
      <nav className="fixed inset-x-0 bottom-0 grid grid-cols-5 border-t border-[var(--border)] bg-[var(--surface)] lg:hidden">
        {tabs.map((item) => (
          <a key={item.href} href={item.href} className="px-1 py-3 text-center text-xs">
            {item.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
