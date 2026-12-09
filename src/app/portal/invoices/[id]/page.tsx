import Link from "next/link";
import { notFound } from "next/navigation";
import { PageBody } from "@/components/portal/page";
import { requireUser } from "@/lib/auth/dal";
import { loadInvoiceFor } from "@/lib/finance/queries";
import { InvoiceDocument } from "../../finance/invoice-document";

export default async function ClientInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const loaded = await loadInvoiceFor(me, id);
  // Drafts never reach anyone but the owner, even by direct link.
  if (!loaded || loaded.inv.status === "DRAFT") notFound();
  return (
    <PageBody>
      <Link href="/portal/invoices" className="text-sm font-medium text-graphite hover:text-ink print:hidden">← Invoices</Link>
      <div className="mx-auto mt-4 max-w-3xl">
        <InvoiceDocument inv={loaded.inv} status={loaded.status} paid={loaded.paid} />
      </div>
    </PageBody>
  );
}
