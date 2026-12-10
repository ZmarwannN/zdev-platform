"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Logo } from "@/components/logo";
import { KeyIcon } from "@/components/site/portal-access";
import { ThemeSwitch } from "@/components/theme-switch";

const nav = [
  { href: "/services", label: "Services" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/about", label: "About" },
  { href: "/founder", label: "Founder" },
];

const linkClass = (active: boolean) =>
  `rounded-md px-3 py-2 text-sm font-medium transition hover:text-ink ${active ? "text-ink" : "text-graphite"}`;

// The pathname is request data. Reading it inside its own Suspense boundary keeps routes
// with dynamic params (e.g. /portfolio/[slug]) renderable at runtime under Cache Components.
function ActiveNavLink({ href, label }: { href: string; label: string }) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={linkClass(active)}>
      {label}
    </Link>
  );
}

function NavLink(item: { href: string; label: string }) {
  return (
    <Suspense
      fallback={
        <Link href={item.href} className={linkClass(false)}>
          {item.label}
        </Link>
      }
    >
      <ActiveNavLink {...item} />
    </Suspense>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Open menu: lock the page behind it and let Escape close it.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header
      className={`sticky top-0 z-40 border-b bg-paper/85 backdrop-blur transition-[border-color,box-shadow] duration-300 ${
        scrolled || open ? "border-line shadow-[0_8px_24px_-18px_rgba(17,17,17,0.35)]" : "border-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" aria-label="Z.Dev home" onClick={() => setOpen(false)}>
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {nav.map((item) => (
            <NavLink key={item.href} {...item} />
          ))}
          <ThemeSwitch className="ml-3 !size-10" />
          <Link
            href="/login"
            className="ml-2 inline-flex min-h-10 items-center gap-2 rounded-lg border border-line-strong px-3.5 text-sm font-semibold transition hover:border-ink"
          >
            <KeyIcon className="size-4 text-signal-ink" />
            Sign in
          </Link>
          <Link
            href="/contact"
            className="ml-2 inline-flex min-h-10 items-center rounded-lg bg-ink px-4 text-sm font-semibold text-paper hover:bg-ink/85"
          >
            Start a project
          </Link>
        </nav>
        <ThemeSwitch className="ml-auto mr-2 md:hidden" />
        <Link
          href="/login"
          aria-label="Team and client sign-in"
          className="mr-2 inline-flex size-11 items-center justify-center rounded-lg border border-line-strong md:hidden"
        >
          <KeyIcon className="size-5 text-signal-ink" />
        </Link>
        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-lg border border-line-strong md:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" /> : <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />}
          </svg>
        </button>
      </div>
      {open && (
        <button
          type="button"
          aria-label="Close menu"
          tabIndex={-1}
          onClick={() => setOpen(false)}
          className="animate-fade-in fixed inset-x-0 bottom-0 top-16 bg-ink/40 backdrop-blur-[2px] md:hidden"
        />
      )}
      {open && (
        <nav
          id="mobile-nav"
          aria-label="Mobile"
          className="animate-drop-in stagger absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-paper px-5 pb-6 pt-2 shadow-xl md:hidden"
        >
          {[...nav, { href: "/contact", label: "Contact" }].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="flex min-h-12 items-center border-b border-line text-base font-medium"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/contact"
            onClick={() => setOpen(false)}
            className="mt-5 flex min-h-12 items-center justify-center rounded-lg bg-signal font-semibold text-ink"
          >
            Start a project
          </Link>
          <Link
            href="/login"
            onClick={() => setOpen(false)}
            className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-lg border border-ink font-semibold"
          >
            <KeyIcon className="size-5 text-signal-ink" />
            Team &amp; client sign-in
          </Link>
        </nav>
      )}
    </header>
  );
}
