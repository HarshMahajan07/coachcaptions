import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "CoachCaptions — On-device video captioning and 37 free browser tools";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background: "#050508",
          color: "#f8fafc",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: 28, fontWeight: 700 }}>
          <span>CoachCaptions</span>
          <span style={{ color: "#a78bfa" }}>.ai</span>
          <span
            style={{
              marginLeft: "auto",
              fontSize: 20,
              padding: "8px 18px",
              borderRadius: 999,
              border: "1px solid rgba(167,139,250,0.4)",
              color: "#ddd6fe",
            }}
          >
            No video upload · Free
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.08, letterSpacing: "-0.02em" }}>
            Every edit stays on this device.
          </div>
          <div style={{ fontSize: 28, color: "#94a3b8", lineHeight: 1.4 }}>
            Auto-captions (40+ languages), SRT/VTT export, compress, crop, trim &amp; 37 tools.
            Needs internet once to load — zero server compute.
          </div>
        </div>
        <div style={{ fontSize: 22, color: "#a78bfa" }}>caption.ananth.cloud</div>
      </div>
    ),
    size,
  );
}
