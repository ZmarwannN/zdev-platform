type Props = { className?: string; tone?: "ink" | "paper" };

/** Z.Dev mark: ink square, solid block Z, signal-orange dot. */
export function LogoMark({ className = "size-9", tone = "ink" }: Props) {
  // Theme tokens, so the mark inverts with dark mode (and stays as-is inside .keep-dark blocks).
  const bg = tone === "ink" ? "var(--color-ink)" : "var(--color-paper)";
  const fg = tone === "ink" ? "var(--color-paper)" : "var(--color-ink)";
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect x="2" y="2" width="60" height="60" rx="8" fill={bg} />
      <path d="M14 16h30v8L27 40h17v8H14v-8l17-16H14z" fill={fg} />
      <rect x="48" y="40" width="8" height="8" fill="#FF5A1F" />
    </svg>
  );
}

export function Logo({ className = "", tone = "ink" }: Props) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className="size-8" tone={tone} />
      <span
        className={`font-display text-xl font-extrabold tracking-tight ${tone === "ink" ? "text-ink" : "text-paper"}`}
      >
        Z<span className="text-signal">.</span>Dev
      </span>
    </span>
  );
}
