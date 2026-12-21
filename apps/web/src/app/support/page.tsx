import type { Metadata } from "next";
import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/landing/chrome";

export const metadata: Metadata = { title: "Contact" };

export default function SupportPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)]">
      <PublicHeader />
      <main className="mx-auto w-full max-w-[1120px] flex-1 px-5 py-16 sm:px-8">
        <div className="max-w-[640px]">
        <h1 className="text-4xl font-semibold tracking-tight">Contact</h1>
        <p className="mt-5 text-[15px] leading-7 text-[var(--text-muted)]">
          Sign in to open a support ticket. Do not send an MT5 password. Company details are a placeholder until counsel and the operator fill them in: [COMPANY NAME], [REGISTERED ADDRESS].
        </p>
        <p className="mt-6 text-[15px]">
          Email <a href="mailto:support@example.com">support@example.com</a>
        </p>
        <p className="mt-8 text-sm text-[var(--text-muted)]">
          <Link href="/login">Sign in</Link>
          <span className="px-2">·</span>
          <Link href="/faq">FAQ</Link>
        </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
