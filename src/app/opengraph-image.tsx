import { ImageResponse } from "next/og";

export const alt = "Rugdle: can you spot the rug?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Link preview card for the site (X, Telegram, Discord). */
export default function OpengraphImage() {
  const rug = "M80,300 L180,260 L260,280 L340,220 L420,240 L470,230 L520,380 L600,470 L700,500 L800,505 L900,510";
  const rocket = "M80,330 L180,320 L260,290 L340,300 L420,260 L470,250 L540,200 L620,140 L700,120 L800,90 L900,100";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0a0c11", color: "#e9ecf3", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 0 0 80px", width: 620 }}>
          <div style={{ fontSize: 34, letterSpacing: 10, fontWeight: 800 }}>RUGDLE</div>
          <div style={{ fontSize: 72, fontWeight: 800, lineHeight: 1.05, marginTop: 16 }}>Can you spot the rug?</div>
          <div style={{ fontSize: 28, color: "#8a93a8", marginTop: 20 }}>
            {"Real Solana tokens, frozen at 48 hours. Call it, then see what happened."}
          </div>
          <div style={{ display: "flex", gap: 14, marginTop: 34, fontSize: 40 }}>{"🟩🟩🟥🟩🟩"}</div>
        </div>
        <svg width={560} height={630} viewBox="0 0 1000 630">
          <line x1={470} x2={470} y1={60} y2={570} stroke="#e9ecf3" strokeOpacity={0.3} strokeWidth={3} />
          <path d={rug} fill="none" stroke="#ff5468" strokeWidth={10} strokeLinejoin="round" />
          <path d={rocket} fill="none" stroke="#2ad39b" strokeWidth={10} strokeLinejoin="round" />
        </svg>
      </div>
    ),
    size,
  );
}
