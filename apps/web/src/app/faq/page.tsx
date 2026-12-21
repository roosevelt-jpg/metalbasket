import type { Metadata } from "next";
import { PublicFooter, PublicHeader } from "@/components/landing/chrome";
import { FaqList } from "./faq-list";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Questions about MetalBasket, the PU Prime referral, the own-broker fee, and the risks of trading gold and silver.",
};

export default function FaqPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <PublicHeader />
      <main className="mx-auto max-w-[760px] px-5 py-14 sm:px-8">
        <p className="text-[12px] tracking-[0.08em] text-[var(--text-muted)]">Support</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">FAQ</h1>
        <p className="mt-4 max-w-xl text-[15px] leading-7 text-[var(--text-muted)]">
          Access, the EA, and the risks of trading gold and silver. Search filters the questions on this page.
        </p>
        <FaqList />
      </main>
      <PublicFooter />
    </div>
  );
}
