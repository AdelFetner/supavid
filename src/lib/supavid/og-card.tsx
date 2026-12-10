// Shared drawing for Open Graph images (rendered by next/og, so flexbox + inline styles only).
// Uses the bundled default font, so no network fetches happen at render time.

export const OG_SIZE = { width: 1200, height: 630 };

const PALETTE = {
  background: "#090a0d",
  surface: "#0e1016",
  foreground: "#f4f5f8",
  muted: "#9ba3b4",
  primary: "#ff5e2b",
  primarySoft: "#ff9c7a",
  border: "rgba(214,228,255,0.10)",
};

export const MARK_GRADIENT = "linear-gradient(180deg, #f55926 0%, #de4111 55%, #c43308 100%)";

/** The lucide Clapperboard glyph used in the header logo mark. */
export function ClapperGlyph({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="m12.296 3.464 3.02 3.956" />
      <path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z" />
      <path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path d="m6.18 5.276 3.1 3.899" />
    </svg>
  );
}

export function LogoMark({ size }: { size: number }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.28),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundImage: MARK_GRADIENT,
        border: `${Math.max(1, Math.round(size / 32))}px solid rgba(253,186,116,0.30)`,
      }}
    >
      <ClapperGlyph size={Math.round(size * 0.5)} />
    </div>
  );
}

/** 1200x630 card: wordmark on top, a big line of text, and a footer line. */
export function OgCard({ eyebrow, headline, footer }: { eyebrow: string; headline: string; footer: string }) {
  const long = headline.length > 90;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 72px",
        backgroundColor: PALETTE.background,
        backgroundImage:
          "radial-gradient(circle at 88% 0%, rgba(255,94,43,0.22) 0%, rgba(255,94,43,0) 46%), radial-gradient(circle at 0% 100%, rgba(255,94,43,0.08) 0%, rgba(255,94,43,0) 40%)",
        color: PALETTE.foreground,
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <LogoMark size={56} />
        <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: "-0.03em" }}>Supavid</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ fontSize: 26, color: PALETTE.primarySoft }}>{eyebrow}</div>
        <div
          style={{
            fontSize: long ? 50 : 64,
            lineHeight: 1.12,
            fontWeight: 700,
            letterSpacing: "-0.03em",
            maxWidth: 1040,
          }}
        >
          {headline}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderTop: `1px solid ${PALETTE.border}`,
          paddingTop: 24,
          fontSize: 24,
          color: PALETTE.muted,
        }}
      >
        <div>{footer}</div>
        <div style={{ color: PALETTE.primary }}>supavid.vercel.app</div>
      </div>
    </div>
  );
}
