import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal-document";

export const metadata: Metadata = { title: "Risk disclosure" };

export default function RiskPage() {
  return <LegalDocument name="risk" />;
}
