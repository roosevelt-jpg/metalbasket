import type { Metadata } from "next";
import { prisma } from "@metalbasket/db";
import { Landing } from "@/components/landing/landing";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "MetalBasket",
  description:
    "An Expert Advisor trades gold and silver in baskets on your own MT5 account. You can pause it from the dashboard. Trading involves risk of loss.",
  openGraph: {
    title: "MetalBasket",
    description: "Gold and silver scalping on your own MT5 account. You stay in control.",
    url: "/",
  },
};

export default async function HomePage() {
  const setting = await prisma.appSetting.findUnique({ where: { key: "PAID_PRICE_USD" } });
  const priceUsd = typeof setting?.value === "number" ? setting.value : 50;
  return <Landing priceUsd={priceUsd} />;
}
