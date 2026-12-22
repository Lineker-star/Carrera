import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 } as const;

/** Brand card used for every Open Graph image: title, optional subtitle, tagline. */
export function ogCard({
  title,
  subtitle,
  tagline,
}: {
  title: string;
  subtitle?: string | null;
  tagline: string;
}) {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: "#112D4E",
        color: "#FFFFFF",
      }}
    >
      <div style={{ fontSize: 40, fontWeight: 700, color: "#F9B233" }}>
        Carreraa
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div
          style={{
            fontSize: title.length > 60 ? 54 : 72,
            fontWeight: 800,
            lineHeight: 1.1,
          }}
        >
          {title.slice(0, 120)}
        </div>
        {subtitle ? (
          <div style={{ fontSize: 34, opacity: 0.85 }}>
            {subtitle.slice(0, 120)}
          </div>
        ) : null}
      </div>
      <div style={{ fontSize: 30, opacity: 0.8 }}>{tagline}</div>
    </div>,
    OG_SIZE,
  );
}
