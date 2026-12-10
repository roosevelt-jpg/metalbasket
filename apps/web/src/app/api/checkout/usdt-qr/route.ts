import { loadCheckoutConfig } from "@metalbasket/db";
import QRCode from "qrcode";

/** Same-origin SVG/PNG QR so CSP img-src 'self' allows it. */
export async function GET() {
  const config = await loadCheckoutConfig();
  if (config.usdtQrUrl && (config.usdtQrUrl.startsWith("/") || config.usdtQrUrl.startsWith("data:"))) {
    if (config.usdtQrUrl.startsWith("data:")) {
      const match = /^data:([^;]+);base64,(.+)$/.exec(config.usdtQrUrl);
      if (match) {
        return new Response(Buffer.from(match[2], "base64"), {
          headers: {
            "content-type": match[1],
            "cache-control": "private, max-age=60",
          },
        });
      }
    }
    return Response.redirect(new URL(config.usdtQrUrl, process.env.NEXT_PUBLIC_APP_URL ?? "http://127.0.0.1:3000"));
  }
  const payload = `${config.usdtNetwork}:${config.usdtWalletAddress}`;
  const png = await QRCode.toBuffer(payload, {
    type: "png",
    width: 240,
    margin: 2,
    errorCorrectionLevel: "M",
  });
  return new Response(new Uint8Array(png), {
    headers: {
      "content-type": "image/png",
      "cache-control": "private, max-age=60",
    },
  });
}
