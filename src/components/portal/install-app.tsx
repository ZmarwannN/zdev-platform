"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** "Install app" button, shown only when the browser offers installation (Chrome, Edge, Android). */
export function InstallAppButton({ collapsed }: { collapsed?: boolean }) {
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const iosHint = useSyncExternalStore(
    () => () => {},
    () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.matchMedia("(display-mode: standalone)").matches,
    () => false,
  );

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (collapsed) return null;
  if (evt) {
    return (
      <button
        type="button"
        onClick={async () => {
          await evt.prompt();
          await evt.userChoice;
          setEvt(null);
        }}
        className="mb-2 flex min-h-10 w-full items-center gap-3 rounded-lg border border-[#2a2a2a] px-3 text-sm font-semibold text-paper hover:border-signal"
      >
        <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-signal" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
        </svg>
        Install Z.Dev app
      </button>
    );
  }
  if (iosHint) {
    return <p className="mb-2 px-3 text-xs leading-relaxed text-[#8c8c86]">Install: tap Share, then “Add to Home Screen”.</p>;
  }
  return null;
}
