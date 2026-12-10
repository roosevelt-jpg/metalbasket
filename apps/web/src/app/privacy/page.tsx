import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal-document";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return <LegalDocument name="privacy" />;
}
