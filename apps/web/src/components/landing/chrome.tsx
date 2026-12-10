"use client";

import { Button } from "@metalbasket/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function StartButton({
  children,
  className,
  href = "/signup",
}: {
  children: string;
  className?: string;
  href?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  return (
    <Button
      type="button"
      className={className}
      loading={loading}
      onClick={() => {
        setLoading(true);
        router.push(href);
      }}
    >
      {children}
    </Button>
  );
}

export function MobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <button type="button" aria-label="Open menu" className="inline-flex min-h-11 min-w-11 items-center justify-center" onClick={() => setOpen(true)}>
        <MenuIcon />
      </button>
      {open ? (
        <div className="fixed inset-0 z-40 bg-[var(--bg)] p-6">
          <button type="button" aria-label="Close menu" className="inline-flex min-h-11 min-w-11 items-center justify-center" onClick={() => setOpen(false)}>
            <CloseIcon />
          </button>
          <nav className="mt-8 flex flex-col gap-4 text-lg">
            <a href="#how" onClick={() => setOpen(false)}>How it works</a>
            <a href="#safety" onClick={() => setOpen(false)}>Safety</a>
            <Link href="/faq" className="text-[var(--text)] no-underline">FAQ</Link>
            <Link href="/login" className="text-[var(--text)] no-underline">Sign in</Link>
            <StartButton>Get started free</StartButton>
          </nav>
        </div>
      ) : null}
    </div>
  );
}

export function StickyStart() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const hero = document.getElementById("hero");
    if (!hero) return;
    const observer = new IntersectionObserver(([entry]) => setShow(!entry?.isIntersecting), { threshold: 0.1 });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);
  if (!show) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)] p-3 lg:hidden">
      <StartButton className="w-full">Get started free</StartButton>
    </div>
  );
}

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
      <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
      <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
