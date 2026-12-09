import Link from "next/link";
import { ActionForm } from "@/components/portal/form";
import { PageBody, PageHeader, Panel } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { projectFormData } from "@/lib/projects/form-data";
import { createProject } from "../actions";
import { ProjectFields } from "../project-fields";

export const metadata = { title: "New project" };

export default async function NewProjectPage() {
  const me = await requirePagePermission("projects.create");
  const { orgs, managers } = await projectFormData();
  const canReassign = me.permissions.has("projects.manage_all");
  return (
    <PageBody>
      <Link href="/portal/projects" className="text-sm font-medium text-graphite hover:text-ink">← Projects</Link>
      <div className="mt-4">
        <PageHeader title="New project" description="Gets the next ZDEV-PRJ ID. You can add the team, milestones and tasks next." />
      </div>
      <Panel className="mt-6 max-w-3xl">
        <ActionForm action={createProject} submitLabel="Create project">
          <ProjectFields orgs={orgs} managers={managers} canReassign={canReassign} p={{ managerId: me.id, status: "PLANNING" }} />
        </ActionForm>
      </Panel>
    </PageBody>
  );
}
