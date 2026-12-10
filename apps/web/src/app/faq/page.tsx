import type { Metadata } from "next";
import Link from "next/link";
import { FaqList } from "./faq-list";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Questions about MetalBasket, the PU Prime referral, the own-broker fee, and the risks of trading gold and silver.",
};

export default function FaqPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/" className="text-sm text-[var(--text-muted)] no-underline">MetalBasket</Link>
      <h1 className="mt-4 text-3xl font-semibold">FAQ</h1>
      <FaqList />
    </main>
  );
}
