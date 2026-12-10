import { ImageResponse } from "next/og";

export const alt = "MetalBasket. Gold and silver on your own MT5 account.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          background: "#0B0D10",
          color: "#E7ECF2",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
        }}
      >
        <div style={{ color: "#D4A537", fontSize: 28 }}>MetalBasket</div>
        <div style={{ fontSize: 64, marginTop: 24, lineHeight: 1.1 }}>
          Gold and silver on your own MT5 account
        </div>
        <div style={{ color: "#8A97A6", fontSize: 28, marginTop: 24 }}>Trading involves risk of loss.</div>
      </div>
    ),
    size,
  );
}
