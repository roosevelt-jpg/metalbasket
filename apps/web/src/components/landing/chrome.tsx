"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export function Logo({ className }: { className?: string }) {
  return (
    <svg className={className} width="22" height="22" viewBox="0 0 26 26" aria-hidden>
      <circle cx="10" cy="13" r="8" fill="none" stroke="var(--gold)" strokeWidth="2.25" />
      <circle cx="17" cy="13" r="8" fill="none" stroke="var(--silver)" strokeWidth="2.25" />
    </svg>
  );
}

export function StartButton({
  children,
  className,
  href = "/signup",
}: {
  children: string;
  className?: string;
  href?: string;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center rounded-md bg-[var(--primary)] px-5 text-[15px] font-medium text-[var(--on-primary)] no-underline hover:no-underline hover:brightness-110 ${className ?? "min-h-11"}`}
    >
      {children}
    </Link>
  );
}

export function PublicHeader({ sectionLinks = false }: { sectionLinks?: boolean }) {
  const how = sectionLinks ? "#how" : "/#how";
  const safety = sectionLinks ? "#safety" : "/#safety";
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center gap-8 px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight text-[var(--text)] no-underline">
          <Logo />
          MetalBasket
        </Link>
        <nav className="hidden flex-1 items-center gap-7 text-[13px] text-[var(--text-muted)] lg:flex" aria-label="Primary">
          <a href={how} className="text-[var(--text-muted)] no-underline hover:text-[var(--text)]">
            How it works
          </a>
          <a href={safety} className="text-[var(--text-muted)] no-underline hover:text-[var(--text)]">
            Safety
          </a>
          <Link href="/faq" className="text-[var(--text-muted)] no-underline hover:text-[var(--text)]">
            FAQ
          </Link>
        </nav>
        <div className="ml-auto hidden items-center gap-5 lg:flex">
          <Link href="/login" className="text-[13px] text-[var(--text)] no-underline">
            Sign in
          </Link>
          <StartButton className="min-h-9 px-3.5 text-[13px]">Get started free</StartButton>
        </div>
        <div className="ml-auto lg:hidden">
          <MobileNav how={how} safety={safety} />
        </div>
      </div>
    </header>
  );
}

export function PublicFooter({ risk }: { risk?: string }) {
  return (
    <footer className="border-t border-[var(--border)]">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-6 px-5 py-10 sm:px-8">
        {risk ? <p className="max-w-3xl text-xs leading-6 text-[var(--text-muted)]">Risk warning: {risk}</p> : null}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-[13px] text-[var(--text-muted)]">
          <Link href="/terms" className="text-[var(--text-muted)] no-underline hover:text-[var(--text)]">
            Terms
          </Link>
          <Link href="/privacy" className="text-[var(--text-muted)] no-underline hover:text-[var(--text)]">
            Privacy
          </Link>
          <Link href="/risk" className="text-[var(--text-muted)] no-underline hover:text-[var(--text)]">
            Risk disclosure
          </Link>
          <Link href="/support" className="text-[var(--text-muted)] no-underline hover:text-[var(--text)]">
            Contact
          </Link>
          <span className="sm:ml-auto">[COMPANY NAME] · [REGISTERED ADDRESS]</span>
        </div>
        {risk ? (
          <p className="text-xs text-[var(--text-muted)]">
            Not available in countries the operator blocks after legal review. This sample configuration blocks none.
          </p>
        ) : null}
      </div>
    </footer>
  );
}

export function MobileNav({ how, safety }: { how: string; safety: string }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const menu =
    open && mounted
      ? createPortal(
          <div className="fixed inset-0 z-50 bg-[var(--bg)] px-5 py-4 lg:hidden">
            <div className="flex h-12 items-center justify-between">
              <span className="flex items-center gap-2.5 text-[15px] font-semibold text-[var(--text)]">
                <Logo />
                MetalBasket
              </span>
              <button
                type="button"
                aria-label="Close menu"
                className="inline-flex min-h-11 min-w-11 items-center justify-center text-[var(--text)]"
                onClick={() => setOpen(false)}
              >
                <CloseIcon />
              </button>
            </div>
            <nav className="mt-8 flex flex-col gap-1 text-[17px]" aria-label="Primary">
              <a href={how} className="py-3 text-[var(--text)] no-underline" onClick={() => setOpen(false)}>
                How it works
              </a>
              <a href={safety} className="py-3 text-[var(--text)] no-underline" onClick={() => setOpen(false)}>
                Safety
              </a>
              <Link href="/faq" className="py-3 text-[var(--text)] no-underline" onClick={() => setOpen(false)}>
                FAQ
              </Link>
              <Link href="/login" className="py-3 text-[var(--text)] no-underline">
                Sign in
              </Link>
              <div className="pt-4">
                <StartButton className="w-full">Get started free</StartButton>
              </div>
            </nav>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-label="Open menu"
        aria-expanded={open}
        className="inline-flex min-h-11 min-w-11 items-center justify-center text-[var(--text)]"
        onClick={() => setOpen(true)}
      >
        <MenuIcon />
      </button>
      {menu}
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
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--bg)] p-3 lg:hidden">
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
