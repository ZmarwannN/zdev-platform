"use client";

import { useEffect, useSyncExternalStore } from "react";

// Light/dark switch. The theme lives on <html data-theme>, set before first paint by the
// script in app/layout.tsx. Until someone uses the switch, it follows the device setting.

export const THEME_KEY = "zdev.theme";

/** Runs inline in <head>: picks the stored choice, else the device setting, with no flash. */
export const themeInitScript = `try{var t=localStorage.getItem("${THEME_KEY}");var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light"}catch(e){}`;

type Theme = "light" | "dark";

function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}
const getTheme = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

function apply(theme: Theme) {
  const root = document.documentElement;
  // Fade colours for a moment so the switch feels smooth rather than a hard flash.
  root.classList.add("theme-fade");
  root.dataset.theme = theme;
  window.setTimeout(() => root.classList.remove("theme-fade"), 350);
}

export function ThemeSwitch({ className = "", tone = "default" }: { className?: string; tone?: "default" | "sidebar" }) {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "light" as Theme);
  const dark = theme === "dark";

  // While no explicit choice is stored, keep following the device (e.g. sunset auto-switch).
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (!localStorage.getItem(THEME_KEY)) apply(mq.matches ? "dark" : "light");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const toggle = () => {
    const next: Theme = dark ? "light" : "dark";
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
    apply(next);
  };

  const look =
    tone === "sidebar"
      ? "text-[#d6d6d0] hover:bg-[#232323] hover:text-paper"
      : "border border-line-strong text-ink hover:border-ink";

  return (
    <button
      type="button"
      onClick={toggle}
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className={`relative inline-flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg transition-colors ${look} ${className}`}
    >
      {/* Sun */}
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={`absolute size-5 transition-all duration-500 ease-out ${dark ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100"}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
      {/* Moon */}
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={`absolute size-5 transition-all duration-500 ease-out ${dark ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0"}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" />
        <circle cx="18" cy="5" r="1.2" fill="#FF5A1F" stroke="none" />
      </svg>
    </button>
  );
}
