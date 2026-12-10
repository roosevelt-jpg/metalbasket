import type { Metadata } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import { MaintenanceGate } from "@/components/maintenance-gate";
import { Providers } from "./providers";
import "./globals.css";

const inter = localFont({
  src: "../fonts/inter-latin.woff2",
  weight: "400 600",
  variable: "--font-inter",
  display: "swap",
});

const mono = localFont({
  src: "../fonts/jetbrains-mono-latin.woff2",
  weight: "400 500",
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://127.0.0.1:3000"),
  title: {
    default: "MetalBasket",
    template: "%s · MetalBasket",
  },
  description:
    "An Expert Advisor for gold and silver that runs on your own MT5 account. You watch it and you can pause it. Trading involves risk of loss.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const headerList = await headers();
  const nonce = headerList.get("x-nonce") ?? undefined;
  const pathname = headerList.get("x-pathname") ?? "/";
  return (
    <html lang="en" className={`dark ${inter.variable} ${mono.variable}`}>
      <body className="bg-[var(--bg)] font-sans text-[var(--text)] antialiased" data-nonce={nonce}>
        <Providers>
          <MaintenanceGate pathname={pathname}>{children}</MaintenanceGate>
        </Providers>
      </body>
    </html>
  );
}
