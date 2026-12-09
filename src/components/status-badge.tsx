import type { PortfolioStatus } from "@/generated/prisma/enums";

const labels: Record<PortfolioStatus, { text: string; cls: string }> = {
  LIVE: { text: "Live", cls: "bg-[#e3f5ea] text-[#16653a]" },
  IN_DEVELOPMENT: { text: "In development", cls: "bg-signal-soft text-signal-ink" },
  PROTOTYPE: { text: "Prototype", cls: "bg-[#e8ecfb] text-[#2f3f9e]" },
  CONCEPT: { text: "Concept", cls: "bg-line text-graphite" },
};

export function StatusBadge({ status }: { status: PortfolioStatus | null }) {
  if (!status) return null;
  const s = labels[status];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}>{s.text}</span>
  );
}
