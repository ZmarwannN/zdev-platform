import Link from "next/link";
import { notFound } from "next/navigation";
import { Checkbox, SelectField, TextField } from "@/components/portal/fields";
import { ActionForm } from "@/components/portal/form";
import { PageBody, PageHeader, Panel } from "@/components/portal/page";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { inviteClient } from "../../people/actions";

export const metadata = { title: "Invite client" };

export default async function NewClientPage() {
  const me = await requireUser();
  if (!me.permissions.has("clients.manage") && !me.permissions.has("clients.create")) notFound();
  const orgs = await db.clientOrganization.findMany({ where: { archivedAt: null }, orderBy: { companyName: "asc" }, select: { id: true, companyName: true } });
  return (
    <PageBody>
      <Link href="/portal/clients" className="text-sm font-medium text-graphite hover:text-ink">← Clients</Link>
      <div className="mt-4">
        <PageHeader
          title="Invite client"
          description="Creates the client's account with the next ZDEV-CLI ID and a 7-day link to set their own password."
        />
      </div>
      <Panel className="mt-6 max-w-3xl">
        <ActionForm action={inviteClient} submitLabel="Create account and invite">
          <fieldset className="space-y-5">
            <legend className="text-sm font-semibold">Company</legend>
            <SelectField
              name="organizationId"
              label="Existing company"
              defaultValue=""
              options={[{ value: "", label: "New company (enter below)" }, ...orgs.map((o) => ({ value: o.id, label: o.companyName }))]}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="companyName" label="New company name" hint="Leave empty when you picked an existing company." />
              <TextField name="industry" label="Industry" />
            </div>
          </fieldset>
          <fieldset className="space-y-5 border-t border-line pt-5">
            <legend className="sr-only">Contact</legend>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="name" label="Contact name" required />
              <TextField name="email" label="Email" type="email" required />
              <TextField name="jobTitle" label="Job title" />
            </div>
            <Checkbox name="isPrimary" label="Primary contact" hint="The main person for approvals and invoices." defaultChecked />
          </fieldset>
        </ActionForm>
      </Panel>
    </PageBody>
  );
}
