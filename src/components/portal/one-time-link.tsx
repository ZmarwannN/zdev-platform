"use client";

import { useState } from "react";

/** Shows a one-time invite or reset link with a copy button. It is not shown again. */
export function OneTimeLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-lg border border-line-strong bg-paper p-3.5">
      <p className="text-xs font-semibold text-graphite">One-time link. Copy it now: it won&apos;t be shown again.</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <code data-testid="one-time-link" className="min-w-0 flex-1 break-all rounded bg-surface px-2.5 py-2 font-mono text-xs">
          {link}
        </code>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard?.writeText(link);
            setCopied(true);
          }}
          className="min-h-10 rounded-lg border border-ink px-3.5 text-sm font-semibold hover:bg-ink hover:text-paper"
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <p className="mt-2 text-xs text-graphite">Send it to the person privately. Anyone with the link can use it until it expires.</p>
    </div>
  );
}
