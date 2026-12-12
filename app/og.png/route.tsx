import { ImageResponse } from "next/og";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

// Built once per deploy into a static /og.png (kept as code so the repo stays text-only).
export const dynamic = "force-static";

const PILLS = ["Novels", "Mystery", "Sci-fi", "Philosophy", "Poetry", "History"];

export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          color: "#eeedf0",
          fontFamily: "serif",
          backgroundColor: "#0a0a0c",
          backgroundImage: "radial-gradient(circle at 50% -10%, rgba(233,184,114,0.40), rgba(10,10,12,0) 60%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 40, fontWeight: 700, fontFamily: "sans-serif" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 64,
              height: 64,
              borderRadius: 16,
              background: "linear-gradient(135deg, #e9b872, #f4d6a8)",
            }}
          >
            <svg viewBox="0 0 24 24" width="38" height="38">
              <path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5c-.8 0-1.5-.7-1.5-1.5v-13Z" fill="#1a1206" opacity="0.55" />
              <path d="M13 4h5.5c.8 0 1.5.7 1.5 1.5v13c0 .8-.7 1.5-1.5 1.5H13V4Z" fill="#1a1206" />
            </svg>
          </div>
          {SITE_NAME}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
          <div style={{ fontSize: 92, fontWeight: 700, lineHeight: 1.0, letterSpacing: -3, maxWidth: 1000 }}>{SITE_TAGLINE}</div>
          <div style={{ display: "flex", gap: 12, fontFamily: "sans-serif" }}>
            {PILLS.map((p) => (
              <div
                key={p}
                style={{
                  display: "flex",
                  fontSize: 26,
                  color: "#c9c7cf",
                  padding: "8px 20px",
                  borderRadius: 999,
                  border: "1px solid rgba(255,255,255,0.18)",
                  background: "rgba(255,255,255,0.04)",
                }}
              >
                {p}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
