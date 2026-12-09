import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge, EmptyState, PageBody, PageHeader } from "@/components/portal/page";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { effectiveStatus, formatAmount, INVOICE_STATUS } from "@/lib/finance/invoice";
import { invoiceScope } from "@/lib/finance/queries";
import { fmtDate } from "@/lib/projects/labels";

export const metadata = { title: "Invoices" };

/** Read-only invoice list for clients (their company) and staff with finance.view_assigned. */
export default async function MyInvoicesPage() {
  const me = await requireUser();
  if (me.permissions.has("finance.manage")) redirect("/portal/finance/invoices");
  const scope = await invoiceScope(me);
  if (!scope) notFound();
  const invoices = await db.invoice.findMany({
    where: scope,
    orderBy: { issueDate: "desc" },
    include: { payments: { select: { amount: true } }, project: { select: { name: true } }, organization: { select: { companyName: true } } },
  });
  const client = me.role === "CLIENT";
  return (
    <PageBody>
      <PageHeader eyebrow={client ? "Your portal" : "Work"} title="Invoices" description={client ? "Invoices from Z.Dev and what's left to pay." : "Invoices on your projects."} />
      <div className="mt-6">
        {invoices.length ? (
          <ul className="divide-y divide-line rounded-card border border-line bg-surface">
            {invoices.map((i) => {
              const paid = i.payments.reduce((s, p) => s + p.amount, 0);
              const st = effectiveStatus(i, paid);
              return (
                <li key={i.id}>
                  <Link href={`/portal/invoices/${i.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 text-sm hover:bg-paper">
                    <span className="w-28 font-mono text-xs font-semibold">{i.publicId}</span>
                    <span className="min-w-0 flex-1 text-graphite">{client ? (i.project?.name ?? "General") : i.organization.companyName}</span>
                    <Badge tone={INVOICE_STATUS[st].tone}>{INVOICE_STATUS[st].label}</Badge>
                    <span className="w-28 text-right text-graphite">Due {fmtDate(i.dueDate)}</span>
                    <span className="w-32 text-right font-mono">{formatAmount(i.status === "VOID" ? 0 : i.total - paid, i.currency)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="No invoices" body={client ? "Invoices from Z.Dev appear here when they're sent." : undefined} />
        )}
      </div>
    </PageBody>
  );
}
