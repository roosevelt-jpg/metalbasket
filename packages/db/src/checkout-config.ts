import { prisma } from "./index.js";

export type CheckoutConfig = {
  priceUsd: number;
  stripePaymentLink: string;
  usdtWalletAddress: string;
  usdtNetwork: string;
  usdtQrUrl: string;
  sampleData: boolean;
};

export async function loadCheckoutConfig(): Promise<CheckoutConfig> {
  const rows = await prisma.appSetting.findMany({
    where: {
      key: {
        in: [
          "PAID_PRICE_USD",
          "STRIPE_PAYMENT_LINK",
          "USDT_WALLET_ADDRESS",
          "USDT_NETWORK",
          "USDT_WALLET_QR_URL",
        ],
      },
    },
  });
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const price = map.get("PAID_PRICE_USD");
  const link = map.get("STRIPE_PAYMENT_LINK");
  const wallet = map.get("USDT_WALLET_ADDRESS");
  const network = map.get("USDT_NETWORK");
  const qr = map.get("USDT_WALLET_QR_URL");
  const walletStr = typeof wallet === "string" ? wallet : "";
  const sample =
    !walletStr ||
    walletStr.includes("Sample") ||
    walletStr.includes("dummy") ||
    (typeof link === "string" && (link.includes("dummy") || link.includes("example.com")));
  return {
    priceUsd: typeof price === "number" ? price : 50,
    stripePaymentLink: typeof link === "string" ? link : "",
    usdtWalletAddress: walletStr || "TSampleWalletAddressNotReal0000001",
    usdtNetwork: typeof network === "string" && network ? network : "TRC20",
    usdtQrUrl: typeof qr === "string" ? qr : "",
    sampleData: sample,
  };
}

/** Build the Stripe Payment Link the subscriber clicks (admin-configured URL). */
export function stripeCheckoutRedirectUrl(input: {
  paymentLink: string;
  accountId: string;
  email?: string | null;
}): string | null {
  const base = input.paymentLink.trim();
  if (!base || base.includes("dummy")) return null;
  try {
    const url = new URL(base);
    url.searchParams.set("client_reference_id", input.accountId);
    if (input.email) url.searchParams.set("prefilled_email", input.email);
    return url.toString();
  } catch {
    return null;
  }
}
