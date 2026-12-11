import Link from "next/link";
import { TextField } from "@/components/portal/fields";
import { ActionForm } from "@/components/portal/form";
import { PageBody, PageHeader, Panel } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { addEmployee } from "../../people/actions";
import { EmployeeFields } from "../../people/employee-fields";
import { TempPasswordField } from "@/components/portal/temp-password";

export const metadata = { title: "Add team member" };

export default async function NewEmployeePage() {
  await requirePagePermission("employees.manage");
  return (
    <PageBody>
      <Link href="/portal/team" className="text-sm font-medium text-graphite hover:text-ink">← Team</Link>
      <div className="mt-4">
        <PageHeader
          title="Add team member"
          description="Creates the account with the next ZDEV-EMP ID and a temporary password you share with them. They choose their own password the first time they sign in."
        />
      </div>
      <Panel className="mt-6 max-w-3xl">
        <ActionForm action={addEmployee} submitLabel="Create account">
          <TextField name="email" label="Work email" type="email" required />
          <EmployeeFields />
          <TempPasswordField />
        </ActionForm>
      </Panel>
    </PageBody>
  );
}
