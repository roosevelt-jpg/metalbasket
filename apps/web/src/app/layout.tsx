import type { Metadata } from "next";
import localFont from "next/font/local";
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
  title: {
    default: "MetalBasket",
    template: "%s · MetalBasket",
  },
  description:
    "An Expert Advisor for gold and silver that runs on your own MT5 account. You watch it and you can pause it.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${inter.variable} ${mono.variable}`}>
      <body className="bg-[var(--bg)] font-sans text-[var(--text)] antialiased">
          <Providers>{children}</Providers>
        </body>
    </html>
  );
}
