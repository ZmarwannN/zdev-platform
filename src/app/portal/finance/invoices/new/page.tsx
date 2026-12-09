import Link from "next/link";
import { ActionForm } from "@/components/portal/form";
import { PageBody, PageHeader, Panel } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { invoiceFormData } from "@/lib/finance/form-data";
import { saveInvoice } from "../../actions";
import { InvoiceFields } from "../../invoice-fields";

export const metadata = { title: "New invoice" };

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  await requirePagePermission("finance.manage");
  const { orgs, projects } = await invoiceFormData();
  const { project } = await searchParams;
  const pre = projects.find((p) => p.id === project);
  return (
    <PageBody>
      <Link href="/portal/finance/invoices" className="text-sm font-medium text-graphite hover:text-ink">← Invoices</Link>
      <div className="mt-4">
        <PageHeader title="New invoice" description="Saved as a draft. It gets its ZDEV-INV number when you send it." />
      </div>
      <Panel className="mt-6 max-w-3xl">
        <ActionForm action={saveInvoice.bind(null, null)} submitLabel="Save draft">
          <InvoiceFields orgs={orgs} projects={projects} i={pre ? { projectId: pre.id, organizationId: pre.organizationId ?? undefined } : undefined} />
        </ActionForm>
      </Panel>
    </PageBody>
  );
}
