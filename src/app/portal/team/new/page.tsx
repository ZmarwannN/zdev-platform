import Link from "next/link";
import { TextField } from "@/components/portal/fields";
import { ActionForm } from "@/components/portal/form";
import { PageBody, PageHeader, Panel } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { inviteEmployee } from "../../people/actions";
import { EmployeeFields } from "../../people/employee-fields";

export const metadata = { title: "Invite team member" };

export default async function NewEmployeePage() {
  await requirePagePermission("employees.manage");
  return (
    <PageBody>
      <Link href="/portal/team" className="text-sm font-medium text-graphite hover:text-ink">← Team</Link>
      <div className="mt-4">
        <PageHeader
          title="Invite team member"
          description="Creates the account with the next ZDEV-EMP ID and a 7-day link for them to set their own password. You never choose or see their password."
        />
      </div>
      <Panel className="mt-6 max-w-3xl">
        <ActionForm action={inviteEmployee} submitLabel="Create account and invite">
          <TextField name="email" label="Work email" type="email" required />
          <EmployeeFields />
        </ActionForm>
      </Panel>
    </PageBody>
  );
}
