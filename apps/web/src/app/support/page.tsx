import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Contact" };

export default function SupportPage() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-3xl font-semibold">Contact</h1>
      <p className="mt-4 text-sm leading-7 text-[var(--text-muted)]">
        Sign in to open a support ticket. Do not send an MT5 password. Company details are a placeholder until counsel and the operator fill them in: [COMPANY NAME], [REGISTERED ADDRESS].
      </p>
      <p className="mt-4 text-sm">
        Email <a href="mailto:support@example.com">support@example.com</a>
      </p>
      <p className="mt-6 text-sm">
        <Link href="/login">Sign in</Link> · <Link href="/faq">FAQ</Link>
      </p>
    </main>
  );
}
