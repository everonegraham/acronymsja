import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Sage library mark matching app/icon.svg, rendered as an SVG data URI for crisp
// Resvg rasterization inside Satori.
const libraryMark = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 24 24" fill="none" stroke="#81b29a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="m16 6 4 14"/>
    <path d="M12 6v14"/>
    <path d="M8 8v12"/>
    <path d="M4 4v16"/>
  </svg>`,
)}`;

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(45deg, #2a4d69 0%, #1a354c 100%)",
        }}
      >
        <img src={libraryMark} width={104} height={104} alt="" />
      </div>
    ),
    { ...size },
  );
}
