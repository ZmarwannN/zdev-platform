import Link from "next/link";
import { notFound } from "next/navigation";
import { TextField } from "@/components/portal/fields";
import { ActionForm } from "@/components/portal/form";
import { PageBody, Panel } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { invoiceFormData } from "@/lib/finance/form-data";
import { formatAmount } from "@/lib/finance/invoice";
import { loadInvoiceFor } from "@/lib/finance/queries";
import { fmtDate } from "@/lib/projects/labels";
import { deleteDraftInvoice, deletePayment, recordPayment, saveInvoice, sendInvoice, voidInvoice } from "../../actions";
import { InvoiceDocument } from "../../invoice-document";
import { InvoiceFields } from "../../invoice-fields";

export default async function InvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const me = await requirePagePermission("finance.manage");
  const { id } = await params;
  const loaded = await loadInvoiceFor(me, id);
  if (!loaded) notFound();
  const { inv, paid, balance, status } = loaded;
  const { created } = await searchParams;
  const draft = inv.status === "DRAFT";
  const today = new Date().toISOString().slice(0, 10);
  return (
    <PageBody>
      <Link href="/portal/finance/invoices" className="text-sm font-medium text-graphite hover:text-ink print:hidden">← Invoices</Link>
      {created === "1" && (
        <p role="status" className="mt-4 rounded-lg border border-[#16653a]/25 bg-[#e3f5ea] px-3.5 py-2.5 text-sm text-[#16653a] print:hidden">
          Draft saved. Check it below, then send it to the client.
        </p>
      )}
      <div className="mt-4 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <InvoiceDocument inv={inv} status={status} paid={paid} />
        <div className="space-y-6 print:hidden">
          {draft ? (
            <>
              <Panel title="Send">
                <ActionForm action={sendInvoice.bind(null, inv.id)} submitLabel="Send to client">
                  <p className="text-sm text-graphite">Gives it the next ZDEV-INV number, shows it in the client&apos;s portal and notifies their contacts. After sending it can&apos;t be edited.</p>
                </ActionForm>
              </Panel>
              <Panel title="Edit draft">
                <EditDraft inv={inv} />
              </Panel>
              <details className="rounded-card border border-line bg-surface p-5">
                <summary className="cursor-pointer text-sm font-semibold text-signal-ink">Delete draft</summary>
                <ActionForm action={deleteDraftInvoice.bind(null, inv.id)} submitLabel="Delete draft" variant="outline" className="mt-4">
                  <label className="flex items-start gap-3 text-sm">
                    <input type="checkbox" name="confirm" className="mt-0.5 size-5 accent-[#c2410c]" />
                    <span>Delete this draft. It was never sent, so no number is used.</span>
                  </label>
                </ActionForm>
              </details>
            </>
          ) : (
            <>
              <Panel title={`Payments (${formatAmount(paid, inv.currency)} of ${formatAmount(inv.total, inv.currency)})`}>
                {inv.payments.length ? (
                  <ul className="mb-4 divide-y divide-line">
                    {inv.payments.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                        <span>
                          <span className="font-mono font-semibold">{formatAmount(p.amount, inv.currency)}</span>
                          <span className="block text-xs text-graphite">{fmtDate(p.paidAt)}{p.method && ` · ${p.method}`}{p.reference && ` · ${p.reference}`}</span>
                        </span>
                        <form action={deletePayment.bind(null, p.id)}>
                          <button type="submit" className="min-h-10 text-xs font-semibold text-signal-ink underline underline-offset-4">Remove</button>
                        </form>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mb-4 text-sm text-graphite">No payments yet.</p>
                )}
                {inv.status !== "VOID" && balance > 0 && (
                  <ActionForm action={recordPayment.bind(null, inv.id)} submitLabel="Record payment" className="border-t border-line pt-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <TextField name="amount" label={`Amount (${inv.currency})`} type="number" required defaultValue={balance / 100} />
                      <TextField name="paidAt" label="Paid on" type="date" required defaultValue={today} />
                      <TextField name="method" label="Method" placeholder="Bank transfer" />
                      <TextField name="reference" label="Reference" />
                    </div>
                  </ActionForm>
                )}
              </Panel>
              {inv.status !== "VOID" && inv.payments.length === 0 && (
                <details className="rounded-card border border-line bg-surface p-5">
                  <summary className="cursor-pointer text-sm font-semibold text-signal-ink">Void invoice</summary>
                  <ActionForm action={voidInvoice.bind(null, inv.id)} submitLabel="Void invoice" variant="outline" className="mt-4">
                    <label className="flex items-start gap-3 text-sm">
                      <input type="checkbox" name="confirm" className="mt-0.5 size-5 accent-[#c2410c]" />
                      <span>Cancel this invoice. It stays on record as void and its number is never reused.</span>
                    </label>
                  </ActionForm>
                </details>
              )}
            </>
          )}
        </div>
      </div>
    </PageBody>
  );
}

async function EditDraft({ inv }: { inv: NonNullable<Awaited<ReturnType<typeof loadInvoiceFor>>>["inv"] }) {
  const { orgs, projects } = await invoiceFormData();
  return (
    <ActionForm action={saveInvoice.bind(null, inv.id)} submitLabel="Save draft">
      <InvoiceFields i={inv} orgs={orgs} projects={projects} />
    </ActionForm>
  );
}
