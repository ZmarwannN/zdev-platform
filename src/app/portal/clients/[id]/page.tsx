import Link from "next/link";
import { notFound } from "next/navigation";
import { Checkbox, TextArea, TextField } from "@/components/portal/fields";
import { ActionForm } from "@/components/portal/form";
import { PageBody, PageHeader, Panel } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { AccountPanel } from "../../people/account-panels";
import { updateClientContact, updateOrganization } from "../../people/actions";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("clients.manage");
  const { id } = await params;
  const u = /^[0-9a-f-]{36}$/i.test(id)
    ? await db.user.findUnique({
        where: { id },
        include: {
          clientContact: { include: { organization: true } },
          invitations: { where: { acceptedAt: null, revokedAt: null }, orderBy: { createdAt: "desc" }, take: 1 },
        },
      })
    : null;
  if (!u || u.role !== "CLIENT" || !u.clientContact) notFound();
  const c = u.clientContact;
  const o = c.organization;
  return (
    <PageBody>
      <Link href="/portal/clients" className="text-sm font-medium text-graphite hover:text-ink">← Clients</Link>
      <div className="mt-4">
        <PageHeader eyebrow={u.publicId} title={u.name} description={`${o.companyName} · ${u.email}`} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <Panel title="Contact">
            <ActionForm action={updateClientContact.bind(null, u.id)}>
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField name="name" label="Name" required defaultValue={u.name} />
                <TextField name="jobTitle" label="Job title" defaultValue={c.jobTitle} />
              </div>
              <Checkbox name="isPrimary" label="Primary contact" defaultChecked={c.isPrimary} />
            </ActionForm>
          </Panel>
          <Panel title="Company">
            <ActionForm action={updateOrganization.bind(null, o.id)} submitLabel="Save company">
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField name="companyName" label="Company name" required defaultValue={o.companyName} />
                <TextField name="industry" label="Industry" defaultValue={o.industry} />
                <TextArea name="billingAddress" label="Billing address" rows={3} defaultValue={o.billingAddress} />
                <TextField name="taxId" label="Tax ID" defaultValue={o.taxId} />
              </div>
            </ActionForm>
          </Panel>
        </div>
        <div className="space-y-6">
          <AccountPanel user={{ ...u, openInviteExpiresAt: u.invitations[0]?.expiresAt }} />
          <Panel title="Client portal">
            <p className="text-sm text-graphite">
              Clients only ever see their own company&apos;s projects, files and invoices. They sign in with{" "}
              <span className="font-mono text-ink">{u.publicId}</span> or their email.
            </p>
          </Panel>
        </div>
      </div>
    </PageBody>
  );
}
