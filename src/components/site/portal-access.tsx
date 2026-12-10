import Link from "next/link";
import { LogoMark } from "@/components/logo";

/** Prominent entry to the portal. /login sends people who are already signed in straight to the portal. */
export function PortalAccessCard({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/login"
      className={`keep-dark group relative flex max-w-md items-center gap-4 overflow-hidden rounded-card border border-ink bg-ink p-3 pr-4 text-paper shadow-[0_1px_0_#000] transition hover:-translate-y-0.5 hover:shadow-[0_10px_30px_-12px_rgba(17,17,17,0.6)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 focus-visible:ring-offset-paper ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/10 to-transparent transition-[left] duration-700 group-hover:left-[110%]"
      />
      <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-white/[0.06] ring-1 ring-white/10">
        <LogoMark className="size-8" tone="paper" />
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#a3a39d]">
          <span className="size-1.5 animate-pulse-dot rounded-full bg-signal" aria-hidden="true" />
          Z.Dev Portal
        </span>
        <span className="mt-0.5 block font-display text-base font-bold">Team &amp; client sign-in</span>
        <span className="block truncate font-mono text-xs text-[#8c8c86]">ZDEV-EMP · ZDEV-CLI</span>
      </span>
      <span
        aria-hidden="true"
        className="ml-auto grid size-10 shrink-0 place-items-center rounded-lg bg-signal text-ink transition group-hover:translate-x-0.5"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
    </Link>
  );
}

export function KeyIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="15" r="4" />
      <path d="M10.85 12.15 19 4M17 6l2 2M14 9l2 2" />
    </svg>
  );
}
