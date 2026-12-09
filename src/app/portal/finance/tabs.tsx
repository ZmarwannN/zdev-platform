import Link from "next/link";
import { PageHeader } from "@/components/portal/page";

const tabs = [
  { href: "/portal/finance", label: "Overview" },
  { href: "/portal/finance/invoices", label: "Invoices" },
  { href: "/portal/finance/expenses", label: "Expenses" },
];

export function FinanceHeader({ current, actions }: { current: string; actions?: React.ReactNode }) {
  return (
    <div>
      <PageHeader eyebrow="Business" title="Finance" description="Invoices, payments and expenses. Only you can see this section." actions={actions} />
      <nav aria-label="Finance sections" className="-mt-px flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={current === t.href ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center border-b-2 px-3 text-sm font-semibold ${current === t.href ? "border-signal text-ink" : "border-transparent text-graphite hover:text-ink"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
