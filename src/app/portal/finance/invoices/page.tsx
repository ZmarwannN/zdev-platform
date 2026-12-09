import Link from "next/link";
import { Badge, EmptyState, PageBody } from "@/components/portal/page";
import { ButtonLink } from "@/components/ui";
import { requirePagePermission } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { effectiveStatus, formatAmount, INVOICE_STATUS } from "@/lib/finance/invoice";
import { fmtDate } from "@/lib/projects/labels";
import { FinanceHeader } from "../tabs";

export const metadata = { title: "Invoices" };

const filters = ["ALL", "DRAFT", "UNPAID", "PAID", "VOID"] as const;
const label = { ALL: "All", DRAFT: "Drafts", UNPAID: "Unpaid", PAID: "Paid", VOID: "Void" };

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePagePermission("finance.manage");
  const { status } = await searchParams;
  const active = filters.find((f) => f === status) ?? "ALL";
  const where =
    active === "ALL" ? {} : active === "UNPAID" ? { status: { in: ["SENT" as const, "PARTIALLY_PAID" as const, "OVERDUE" as const] } } : { status: active };
  const invoices = await db.invoice.findMany({
    where,
    orderBy: [{ createdAt: "desc" }],
    take: 300,
    include: { organization: { select: { companyName: true } }, payments: { select: { amount: true } } },
  });
  return (
    <PageBody>
      <FinanceHeader current="/portal/finance/invoices" actions={<ButtonLink href="/portal/finance/invoices/new" variant="dark">New invoice</ButtonLink>} />
      <div role="group" aria-label="Filter invoices" className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {filters.map((f) => (
          <Link
            key={f}
            href={f === "ALL" ? "/portal/finance/invoices" : `/portal/finance/invoices?status=${f}`}
            aria-current={active === f ? "page" : undefined}
            className={`flex min-h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium ${active === f ? "border-ink bg-ink text-paper" : "border-line-strong bg-surface"}`}
          >
            {label[f]}
          </Link>
        ))}
      </div>
      <div className="mt-5">
        {invoices.length ? (
          <div className="overflow-x-auto rounded-card border border-line bg-surface">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-line text-xs text-graphite">
                <tr>
                  <th className="px-5 py-3 font-medium">Number</th>
                  <th className="px-5 py-3 font-medium">Client</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Due</th>
                  <th className="px-5 py-3 text-right font-medium">Total</th>
                  <th className="px-5 py-3 text-right font-medium">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {invoices.map((i) => {
                  const paid = i.payments.reduce((s, p) => s + p.amount, 0);
                  const st = effectiveStatus(i, paid);
                  return (
                    <tr key={i.id} className="hover:bg-paper">
                      <td className="px-5 py-3 font-mono text-xs">
                        <Link href={`/portal/finance/invoices/${i.id}`} className="font-semibold hover:text-signal-ink">{i.status === "DRAFT" ? "Draft" : i.publicId}</Link>
                      </td>
                      <td className="px-5 py-3">{i.organization.companyName}</td>
                      <td className="px-5 py-3"><Badge tone={INVOICE_STATUS[st].tone}>{INVOICE_STATUS[st].label}</Badge></td>
                      <td className="px-5 py-3 text-graphite">{fmtDate(i.dueDate)}</td>
                      <td className="px-5 py-3 text-right font-mono">{formatAmount(i.total, i.currency)}</td>
                      <td className="px-5 py-3 text-right font-mono">{i.status === "VOID" ? "—" : formatAmount(i.total - paid, i.currency)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No invoices here" body="Create an invoice for a client. It stays a draft until you send it." />
        )}
      </div>
    </PageBody>
  );
}
