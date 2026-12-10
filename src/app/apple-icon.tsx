import { ImageResponse } from "next/og";
import { ClapperGlyph, MARK_GRADIENT } from "@/lib/supavid/og-card";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS rounds the corners itself, so the gradient fills the square edge to edge.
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
          backgroundImage: MARK_GRADIENT,
        }}
      >
        <ClapperGlyph size={96} />
      </div>
    ),
    size
  );
}
