import { Logo } from "@/components/logo";
import { Badge } from "@/components/portal/page";
import type { InvoiceStatus } from "@/generated/prisma/enums";
import { getContactSettings } from "@/lib/content";
import { computeTotals, formatAmount, INVOICE_STATUS, lineTotal } from "@/lib/finance/invoice";
import { fmtDate } from "@/lib/projects/labels";
import { PrintButton } from "./print-button";

type Inv = {
  publicId: string;
  status: InvoiceStatus;
  currency: string;
  issueDate: Date | null;
  dueDate: Date | null;
  taxRateBp: number;
  notes: string | null;
  items: { id: string; description: string; quantity: number; unitPrice: number }[];
  organization: { companyName: string; billingAddress: string | null; taxId: string | null };
  project: { name: string; publicId: string } | null;
};

/** The invoice as the client sees it, laid out for printing or saving as PDF. */
export async function InvoiceDocument({ inv, status, paid }: { inv: Inv; status: InvoiceStatus; paid: number }) {
  const contact = await getContactSettings();
  const { subtotal, tax, total } = computeTotals(inv.items, inv.taxRateBp);
  const money = (n: number) => formatAmount(n, inv.currency);
  const draft = inv.status === "DRAFT";
  return (
    <article className="rounded-card border border-line bg-surface p-6 sm:p-10 print:border-0 print:p-0">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <Logo />
          {contact.email && <p className="mt-3 text-sm text-graphite">{contact.email}</p>}
          {contact.location && <p className="text-sm text-graphite">{contact.location}</p>}
        </div>
        <div className="text-right">
          <p className="font-display text-3xl font-extrabold tracking-tight">Invoice</p>
          <p className="mt-1 font-mono text-sm">{draft ? "Draft (not numbered yet)" : inv.publicId}</p>
          <div className="mt-2 print:hidden">
            <Badge tone={INVOICE_STATUS[status].tone}>{INVOICE_STATUS[status].label}</Badge>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-graphite">Bill to</p>
          <p className="mt-1 font-semibold">{inv.organization.companyName}</p>
          {inv.organization.billingAddress && <p className="whitespace-pre-line text-sm">{inv.organization.billingAddress}</p>}
          {inv.organization.taxId && <p className="text-sm text-graphite">Tax ID {inv.organization.taxId}</p>}
          {inv.project && <p className="mt-2 text-sm text-graphite">Project: {inv.project.name} ({inv.project.publicId})</p>}
        </div>
        <dl className="space-y-1 text-sm sm:text-right">
          <div><dt className="inline text-graphite">Issued </dt><dd className="inline font-medium">{fmtDate(inv.issueDate)}</dd></div>
          <div><dt className="inline text-graphite">Due </dt><dd className="inline font-medium">{fmtDate(inv.dueDate)}</dd></div>
          <div><dt className="inline text-graphite">Currency </dt><dd className="inline font-medium">{inv.currency}</dd></div>
        </dl>
      </div>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[480px] text-left text-sm">
          <thead className="border-b border-ink text-xs text-graphite">
            <tr>
              <th className="py-2 font-medium">Description</th>
              <th className="py-2 text-right font-medium">Qty</th>
              <th className="py-2 text-right font-medium">Unit price</th>
              <th className="py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {inv.items.map((i) => (
              <tr key={i.id}>
                <td className="py-2.5 pr-3">{i.description}</td>
                <td className="py-2.5 text-right font-mono">{i.quantity}</td>
                <td className="py-2.5 text-right font-mono">{money(i.unitPrice)}</td>
                <td className="py-2.5 text-right font-mono">{money(lineTotal(i))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="ml-auto mt-6 max-w-xs space-y-1.5 text-sm">
        <div className="flex justify-between"><dt className="text-graphite">Subtotal</dt><dd className="font-mono">{money(subtotal)}</dd></div>
        {inv.taxRateBp > 0 && (
          <div className="flex justify-between"><dt className="text-graphite">Tax ({inv.taxRateBp / 100}%)</dt><dd className="font-mono">{money(tax)}</dd></div>
        )}
        <div className="flex justify-between border-t border-ink pt-1.5 text-base font-semibold"><dt>Total</dt><dd className="font-mono">{money(total)}</dd></div>
        {paid > 0 && (
          <>
            <div className="flex justify-between"><dt className="text-graphite">Paid</dt><dd className="font-mono">−{money(paid)}</dd></div>
            <div className="flex justify-between font-semibold"><dt>Balance due</dt><dd className="font-mono">{money(total - paid)}</dd></div>
          </>
        )}
      </dl>

      {inv.notes && (
        <div className="mt-8 border-t border-line pt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-graphite">Notes and payment details</p>
          <p className="mt-1 whitespace-pre-line text-sm">{inv.notes}</p>
        </div>
      )}
      {!draft && (
        <div className="mt-8 print:hidden">
          <PrintButton />
        </div>
      )}
    </article>
  );
}
