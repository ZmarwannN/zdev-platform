"use client";

import { ViewTransition } from "react";

/** Transition type set by links that should animate the page change (see PortalNavLink). */
export const NAV_TRANSITION = ["nav"];

/**
 * Animates the main content when the route changes (::view-transition-*(.page) in globals.css).
 * "always": any update of this area animates (public site: content only changes on navigation).
 * "nav": only navigations tagged with NAV_TRANSITION animate, so form saves and live refreshes
 * in the portal update in place instead of flashing the whole page.
 */
export function PageTransition({ children, only = "always" }: { children: React.ReactNode; only?: "always" | "nav" }) {
  const cls = only === "always" ? "page" : { nav: "page", default: "none" };
  return (
    <ViewTransition default="none" update={cls} enter={cls}>
      {children}
    </ViewTransition>
  );
}
