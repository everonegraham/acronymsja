import { ImageResponse } from "next/og";
import { siteConfig } from "../../lib/site";

export const alt = "Acronyms JA Daily Puzzle — One Jamaican acronym a day";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Brand logo badge as an inline SVG data URI (white badge, brand-blue library icon).
const logo = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 32 32">
    <rect width="32" height="32" rx="7" fill="#ffffff"/>
    <g transform="translate(7 7) scale(0.75)" stroke="#2a4d69" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>
    </g>
  </svg>`,
)}`;

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: "36px",
          padding: "76px 80px",
          background: "linear-gradient(135deg, #1a354c 0%, #2a4d69 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top bar: brand badge + Daily Puzzle label */}
        <div style={{ display: "flex", alignItems: "center", gap: "22px" }}>
          <img src={logo} width={76} height={76} alt="" />
          <div
            style={{
              display: "flex",
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "#81b29a",
            }}
          >
            {`${siteConfig.name} · DAILY PUZZLE`}
          </div>
        </div>

        {/* Main headline */}
        <div
          style={{
            display: "flex",
            fontSize: 64,
            fontWeight: 800,
            lineHeight: 1.1,
            letterSpacing: "-0.02em",
            maxWidth: "1000px",
          }}
        >
          Guess Today&apos;s Jamaican Acronym
        </div>

        {/* 3-guess tile motif */}
        <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "10px",
                background: "#e07a5f",
                border: "2px solid rgba(255, 255, 255, 0.22)",
              }}
            />
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "10px",
                background: "#4ade80",
                border: "2px solid rgba(255, 255, 255, 0.25)",
              }}
            />
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "10px",
                background: "rgba(255, 255, 255, 0.06)",
                border: "2px solid rgba(173, 194, 210, 0.48)",
              }}
            />
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 18px",
              borderRadius: "999px",
              background: "rgba(255, 255, 255, 0.08)",
              border: "1px solid rgba(173, 194, 210, 0.3)",
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: "0.14em",
              color: "#e2edf4",
            }}
          >
            3 GUESSES · NO LETTERS
          </div>
        </div>

        {/* Subline */}
        <div
          style={{
            display: "flex",
            fontSize: 28,
            lineHeight: 1.4,
            color: "#adc2d2",
            maxWidth: "940px",
          }}
        >
          One acronym a day, the same for everyone. Resets midnight Jamaica time.
        </div>
      </div>
    ),
    { ...size },
  );
}
