import { ImageResponse } from "next/og";
import { shareImage } from "../../lib/site-metadata";

export const dynamic = "force-static";

export function GET() {
  return new ImageResponse(
    <div style={{
      display: "flex", flexDirection: "column", justifyContent: "center", width: "100%", height: "100%",
      padding: 100, background: "#f8fafc", color: "#0f172a", borderTop: "20px solid #6366f1",
    }}>
      <div style={{ fontSize: 110, fontWeight: 700, letterSpacing: -5 }}>FileKit</div>
      <div style={{ marginTop: 24, fontSize: 48, color: "#4f46e5" }}>Every File. One Toolkit.</div>
      <div style={{ marginTop: 20, fontSize: 32, color: "#475569" }}>Files stay on your device.</div>
    </div>,
    { width: shareImage.width, height: shareImage.height },
  );
}
