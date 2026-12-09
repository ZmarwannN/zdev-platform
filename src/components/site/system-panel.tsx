// Decorative hero visual: a project moving through the Z.Dev pipeline.
const stages = ["Inquiry", "Planning", "In development", "Client review", "Completed"];

export function SystemPanel() {
  return (
    <div aria-hidden="true" className="relative overflow-hidden rounded-card border border-line bg-surface shadow-[0_1px_0_#e4e4e0,0_24px_48px_-24px_rgba(17,17,17,0.18)]">
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <span className="font-mono text-xs text-graphite">ZDEV-PRJ-0001</span>
        <span className="flex items-center gap-2 text-xs font-medium">
          <span className="size-2 animate-pulse-dot rounded-full bg-signal" />
          In development
        </span>
      </div>
      <div className="grid-bg relative space-y-3 p-5">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16 animate-scan bg-gradient-to-b from-transparent via-signal/10 to-transparent" />
        {stages.map((s, i) => (
          <div
            key={s}
            className="flex animate-rise items-center gap-3 rounded-lg border border-line bg-surface/95 px-4 py-3"
            style={{ animationDelay: `${150 + i * 110}ms` }}
          >
            <span
              className={`flex size-6 items-center justify-center rounded-md font-mono text-[11px] font-medium ${
                i < 2 ? "bg-ink text-paper" : i === 2 ? "bg-signal text-ink" : "border border-line-strong text-graphite"
              }`}
            >
              {i < 2 ? "✓" : i + 1}
            </span>
            <span className={`text-sm ${i === 2 ? "font-semibold" : i < 2 ? "text-ink" : "text-graphite"}`}>{s}</span>
            {i === 2 && (
              <span className="ml-auto h-1.5 w-24 overflow-hidden rounded-full bg-line">
                <span className="block h-full w-3/5 rounded-full bg-signal" />
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-line px-5 py-3 font-mono text-[11px] text-graphite">
        <span>owner · pm · dev · client</span>
        <span>one platform</span>
      </div>
    </div>
  );
}
