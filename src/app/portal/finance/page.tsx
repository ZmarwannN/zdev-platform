import Link from "next/link";
import { Badge, PageBody, Panel } from "@/components/portal/page";
import { ButtonLink } from "@/components/ui";
import { requirePagePermission } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { effectiveStatus, formatAmount, INVOICE_STATUS } from "@/lib/finance/invoice";
import { fmtDate } from "@/lib/projects/labels";
import { FinanceHeader } from "./tabs";

export const metadata = { title: "Finance" };

type Totals = Record<string, number>;
const add = (t: Totals, cur: string, n: number) => ((t[cur] = (t[cur] ?? 0) + n), t);
const show = (t: Totals) => (Object.keys(t).length ? Object.entries(t).map(([c, n]) => formatAmount(n, c)).join(" · ") : formatAmount(0, "USD"));

export default async function FinancePage() {
  await requirePagePermission("finance.manage");
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const [open, monthPayments, yearPayments, monthExpenses, drafts] = await Promise.all([
    db.invoice.findMany({
      where: { status: { in: ["SENT", "PARTIALLY_PAID", "OVERDUE"] } },
      include: { payments: { select: { amount: true } }, organization: { select: { companyName: true } } },
      orderBy: { dueDate: "asc" },
    }),
    db.payment.findMany({ where: { paidAt: { gte: monthStart } }, select: { amount: true, invoice: { select: { currency: true } } } }),
    db.payment.findMany({ where: { paidAt: { gte: yearStart } }, select: { amount: true, invoice: { select: { currency: true } } } }),
    db.expense.findMany({ where: { spentAt: { gte: monthStart } }, select: { amount: true, currency: true } }),
    db.invoice.count({ where: { status: "DRAFT" } }),
  ]);
  const outstanding: Totals = {};
  const overdue: Totals = {};
  const rows = open.map((i) => {
    const paid = i.payments.reduce((s, p) => s + p.amount, 0);
    const status = effectiveStatus(i, paid, now);
    add(outstanding, i.currency, i.total - paid);
    if (status === "OVERDUE") add(overdue, i.currency, i.total - paid);
    return { ...i, paid, status };
  });
  const month = monthPayments.reduce((t, p) => add(t, p.invoice.currency, p.amount), {} as Totals);
  const year = yearPayments.reduce((t, p) => add(t, p.invoice.currency, p.amount), {} as Totals);
  const spent = monthExpenses.reduce((t, e) => add(t, e.currency, e.amount), {} as Totals);

  const stat = (label: string, value: string, tone?: "signal") => (
    <div className="rounded-card border border-line bg-surface p-4 sm:p-5">
      <p className="text-xs font-medium text-graphite">{label}</p>
      <p className={`mt-2 font-display text-2xl font-extrabold tracking-tight ${tone === "signal" ? "text-signal-ink" : ""}`}>{value}</p>
    </div>
  );
  return (
    <PageBody>
      <FinanceHeader current="/portal/finance" actions={<ButtonLink href="/portal/finance/invoices/new" variant="dark">New invoice</ButtonLink>} />
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {stat("Received this month", show(month))}
        {stat("Received this year", show(year))}
        {stat("Outstanding", show(outstanding))}
        {stat("Overdue", show(overdue), Object.keys(overdue).length ? "signal" : undefined)}
        {stat("Spent this month", show(spent))}
      </div>
      <div className="mt-6">
        <Panel title="Unpaid invoices" actions={drafts ? <Link href="/portal/finance/invoices?status=DRAFT" className="text-xs font-semibold hover:text-signal-ink">{drafts} draft{drafts === 1 ? "" : "s"}</Link> : undefined}>
          {rows.length ? (
            <ul className="-my-2 divide-y divide-line">
              {rows.map((i) => (
                <li key={i.id}>
                  <Link href={`/portal/finance/invoices/${i.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm hover:text-signal-ink">
                    <span className="w-28 font-mono text-xs">{i.publicId}</span>
                    <span className="min-w-0 flex-1 font-semibold">{i.organization.companyName}</span>
                    <Badge tone={INVOICE_STATUS[i.status].tone}>{INVOICE_STATUS[i.status].label}</Badge>
                    <span className="w-28 text-right text-graphite">Due {fmtDate(i.dueDate)}</span>
                    <span className="w-32 text-right font-mono">{formatAmount(i.total - i.paid, i.currency)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-graphite">Nothing outstanding.</p>
          )}
        </Panel>
      </div>
    </PageBody>
  );
}
