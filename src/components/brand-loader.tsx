/**
 * Branded loading screen: the Z.Dev mark builds itself (tile, block Z wiping in, orange dot
 * dropping into place) on a loop, with a signal-orange progress line underneath.
 * Pure CSS (globals.css, "Loader"), theme tokens only, so it follows light and dark mode.
 * With reduced motion it shows the finished mark and a still label.
 */
export function BrandLoader({
  label = "Loading",
  fullScreen = false,
}: {
  label?: string;
  fullScreen?: boolean;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`zl flex flex-col items-center justify-center gap-6 bg-paper ${
        fullScreen ? "fixed inset-0 z-40 min-h-dvh" : "min-h-[60vh] w-full"
      }`}
    >
      <svg viewBox="0 0 64 64" className={fullScreen ? "size-20" : "size-14"} aria-hidden="true">
        <rect className="zl-tile" x="2" y="2" width="60" height="60" rx="8" fill="var(--color-ink)" />
        <path className="zl-z" d="M14 16h30v8L27 40h17v8H14v-8l17-16H14z" fill="var(--color-paper)" />
        <rect className="zl-dot" x="48" y="40" width="8" height="8" fill="#FF5A1F" />
      </svg>
      <div className="flex flex-col items-center gap-3">
        <span className="font-display text-lg font-extrabold tracking-tight text-ink">
          Z<span className="text-signal">.</span>Dev
        </span>
        <span className="zl-bar relative block h-0.5 w-28 overflow-hidden rounded-full bg-line" aria-hidden="true" />
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-graphite">
          {label}
          <span className="zl-dots" aria-hidden="true" />
        </span>
      </div>
    </div>
  );
}
