"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { Logo, LogoMark } from "@/components/logo";
import { logout } from "@/lib/auth/actions";
import { InstallAppButton } from "./install-app";
import { ThemeSwitch } from "@/components/theme-switch";
import type { NavGroup } from "@/lib/portal-nav";
import { Icon } from "./icons";

type Props = {
  nav: NavGroup[];
  user: { name: string; publicId: string; roleLabel: string };
  /** From the zdev.sidebar cookie, so the sidebar renders at its saved width with no jump. */
  initialCollapsed?: boolean;
  children: ReactNode;
};

function NavList({ nav, collapsed, onNavigate }: { nav: NavGroup[]; collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = (href: string) => (href === "/portal" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav aria-label="Portal" className="flex flex-col gap-6">
      {nav.map((g) => (
        <div key={g.label}>
          {!collapsed && (
            <p className="px-3 pb-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#8c8c86]">{g.label}</p>
          )}
          <ul className="space-y-0.5">
            {g.items.map((i) =>
              i.soon ? (
                <li key={i.href}>
                  <span
                    title={collapsed ? `${i.label} (${i.soon})` : undefined}
                    className="flex min-h-10 cursor-not-allowed items-center gap-3 rounded-lg px-3 text-sm text-[#6f6f6a]"
                  >
                    <Icon name={i.icon} className="size-5 shrink-0" />
                    {!collapsed && (
                      <>
                        <span className="flex-1">{i.label}</span>
                        <span className="rounded bg-[#232323] px-1.5 py-0.5 font-mono text-[10px] text-[#8c8c86]">{i.soon}</span>
                      </>
                    )}
                  </span>
                </li>
              ) : (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    onClick={onNavigate}
                    aria-current={active(i.href) ? "page" : undefined}
                    title={collapsed ? i.label : undefined}
                    className={`flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition ${
                      active(i.href) ? "bg-paper text-ink" : "text-[#d6d6d0] hover:bg-[#232323] hover:text-paper"
                    }`}
                  >
                    <span className="relative">
                      <Icon name={i.icon} className="size-5 shrink-0" />
                      {collapsed && i.count ? <span className="absolute -right-1 -top-1 size-2 rounded-full bg-signal" aria-hidden="true" /> : null}
                    </span>
                    {!collapsed && <span className="flex-1">{i.label}</span>}
                    {!collapsed && i.count ? (
                      <span className="rounded-full bg-signal px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink">
                        {i.count > 99 ? "99+" : i.count}
                        <span className="sr-only"> unread</span>
                      </span>
                    ) : null}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function UserBox({ user, collapsed }: { user: Props["user"]; collapsed?: boolean }) {
  return (
    <div className="border-t border-[#2a2a2a] pt-4">
      <InstallAppButton collapsed={collapsed} />
      {collapsed ? (
        <ThemeSwitch tone="sidebar" className="mx-auto mb-1 flex !size-10" />
      ) : (
        <div className="flex items-center gap-1">
          <Link href="/portal/account" className="block min-w-0 flex-1 rounded-lg px-3 py-2 hover:bg-[#232323]">
            <span className="block truncate text-sm font-semibold text-paper">{user.name}</span>
            <span className="block truncate font-mono text-[11px] text-[#8c8c86]">
              {user.publicId} · {user.roleLabel}
            </span>
          </Link>
          <ThemeSwitch tone="sidebar" className="!size-10" />
        </div>
      )}
      <form action={logout}>
        <button
          type="submit"
          title={collapsed ? "Sign out" : undefined}
          className="mt-1 flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm text-[#d6d6d0] hover:bg-[#232323] hover:text-paper"
        >
          <Icon name="logout" className="size-5 shrink-0" />
          {!collapsed && "Sign out"}
        </button>
      </form>
    </div>
  );
}

export function PortalShell({ nav, user, initialCollapsed = false, children }: Props) {
  const unread = nav.flatMap((g) => g.items).find((i) => i.href === "/portal/notifications")?.count ?? 0;
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [drawer, setDrawer] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- close the drawer on navigation
    setDrawer(false);
  }, [pathname]);

  // While the drawer is open: no background scrolling, Escape closes it.
  useEffect(() => {
    if (!drawer) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawer]);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `zdev.sidebar=${next ? "collapsed" : "open"}; path=/portal; max-age=31536000; samesite=lax; secure`;
  };

  return (
    <div className="min-h-dvh bg-paper lg:flex">
      {/* Desktop sidebar */}
      <aside
        className={`sticky top-0 hidden h-dvh shrink-0 keep-dark flex-col bg-ink p-3 transition-[width] duration-200 print:!hidden lg:flex ${collapsed ? "w-[72px]" : "w-64"}`}
      >
        <div className={`flex items-center py-2 ${collapsed ? "justify-center" : "justify-between px-2"}`}>
          <Link href="/portal" aria-label="Z.Dev portal home">
            {collapsed ? <LogoMark className="size-8" tone="paper" /> : <Logo tone="paper" />}
          </Link>
          {!collapsed && (
            <button type="button" onClick={toggle} aria-label="Collapse sidebar" className="rounded-md p-1.5 text-[#8c8c86] hover:bg-[#232323] hover:text-paper">
              <Icon name="collapse" className="size-4" />
            </button>
          )}
        </div>
        {collapsed && (
          <button type="button" onClick={toggle} aria-label="Expand sidebar" className="mx-auto mt-2 rounded-md p-1.5 text-[#8c8c86] hover:bg-[#232323] hover:text-paper">
            <Icon name="collapse" className="size-4 rotate-180" />
          </button>
        )}
        <div className="mt-6 flex-1 overflow-y-auto">
          <NavList nav={nav} collapsed={collapsed} />
        </div>
        <UserBox user={user} collapsed={collapsed} />
      </aside>

      {/* Mobile top bar + drawer */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-paper/90 px-4 backdrop-blur print:hidden lg:hidden">
        <Link href="/portal" aria-label="Z.Dev portal home">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
        <ThemeSwitch />
        <Link
          href="/portal/notifications"
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          className="relative inline-flex size-11 items-center justify-center rounded-lg border border-line-strong"
        >
          <Icon name="bell" />
          {unread ? <span className="absolute right-2 top-2 size-2.5 rounded-full bg-signal" aria-hidden="true" /> : null}
        </Link>
        <button
          type="button"
          onClick={() => setDrawer(true)}
          aria-label="Open menu"
          aria-expanded={drawer}
          aria-controls="portal-drawer"
          className="inline-flex size-11 items-center justify-center rounded-lg border border-line-strong"
        >
          <Icon name="menu" />
        </button>
        </div>
      </header>
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" className="animate-fade-in absolute inset-0 bg-ink/50 backdrop-blur-[2px]" onClick={() => setDrawer(false)} />
          <div id="portal-drawer" className="animate-slide-in-left absolute inset-y-0 left-0 keep-dark flex w-[85%] max-w-xs flex-col bg-ink p-3 shadow-2xl">
            <div className="flex items-center justify-between px-2 py-2">
              <Logo tone="paper" />
              <button type="button" onClick={() => setDrawer(false)} aria-label="Close menu" className="inline-flex size-11 items-center justify-center rounded-lg text-paper">
                <Icon name="close" />
              </button>
            </div>
            <div className="mt-4 flex-1 overflow-y-auto">
              <NavList nav={nav} onNavigate={() => setDrawer(false)} />
            </div>
            <UserBox user={user} />
          </div>
        </div>
      )}

      <main id="main" className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
