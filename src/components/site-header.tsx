import Link from "next/link";
import { Clapperboard } from "lucide-react";

const NAV_LINKS = [
  { href: "/#create", label: "Create" },
  { href: "/#gallery", label: "Gallery" },
  { href: "/#styles", label: "Styles" },
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-border-subtle bg-[#0b0d12] shadow-[0_1px_0_rgba(0,0,0,0.65)]">
      <div className="mx-auto flex h-full max-w-[1680px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex h-11 shrink-0 items-center gap-2.5 rounded-lg text-foreground focus-ring-crisp"
        >
          <span className="flex size-8 items-center justify-center rounded-[9px] border border-orange-300/30 bg-gradient-to-b from-[#f55926] via-[#de4111] to-[#c43308] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_2px_6px_rgba(0,0,0,0.5)]">
            <Clapperboard className="size-4" aria-hidden="true" />
          </span>
          <span className="font-heading text-[16px] font-bold tracking-[-0.03em]">
            Supavid
          </span>
        </Link>

        <nav aria-label="Main" className="flex items-center gap-0.5 sm:gap-1">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex h-11 items-center rounded-lg px-2.5 text-[13px] font-medium text-muted-foreground transition-colors duration-150 focus-ring-crisp hover:bg-white/[0.06] hover:text-foreground sm:px-3"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
