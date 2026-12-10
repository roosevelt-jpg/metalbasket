import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal-document";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return <LegalDocument name="terms" />;
}
