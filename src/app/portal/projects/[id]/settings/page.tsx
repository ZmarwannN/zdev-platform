import { notFound } from "next/navigation";
import { SelectField, TextField } from "@/components/portal/fields";
import { ActionForm } from "@/components/portal/form";
import { PageBody, Panel } from "@/components/portal/page";
import { requireUser } from "@/lib/auth/dal";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { projectFormData } from "@/lib/projects/form-data";
import { loadProjectAccess } from "@/lib/projects/load";
import { addMember, archiveProject, deleteProject, removeMember, restoreProject, updateProject } from "../../actions";
import { ProjectFields } from "../../project-fields";
import { projectTabs, ProjectHeader } from "../../ui";

export default async function ProjectSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const loaded = await loadProjectAccess(me, id);
  if (!loaded || !loaded.access.manage || loaded.access.asClient) notFound();
  const { access } = loaded;
  const [p, { orgs, managers }, staff, taskCount] = await Promise.all([
    db.project.findUniqueOrThrow({
      where: { id },
      include: {
        organization: { select: { companyName: true } },
        members: { include: { user: { select: { id: true, name: true, publicId: true, role: true } } }, orderBy: { createdAt: "asc" } },
      },
    }),
    projectFormData(),
    db.user.findMany({
      where: { role: { in: ["PROJECT_MANAGER", "DEVELOPER"] }, status: { not: "DEACTIVATED" } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, publicId: true, role: true },
    }),
    db.task.count({ where: { projectId: id } }),
  ]);
  const memberIds = new Set(p.members.map((m) => m.userId));
  const addable = staff.filter((u) => !memberIds.has(u.id) && u.id !== p.managerId);
  const canReassign = me.permissions.has("projects.manage_all");
  return (
    <PageBody>
      <ProjectHeader project={p} tabs={projectTabs(id, access)} current={`/portal/projects/${id}/settings`} />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Panel title="Project details">
          <ActionForm action={updateProject.bind(null, id)}>
            <ProjectFields p={p} orgs={orgs} managers={managers} canReassign={canReassign} progressFromTasks={taskCount > 0} />
          </ActionForm>
        </Panel>
        <div className="space-y-6">
          <Panel title="Team">
            <ul className="divide-y divide-line">
              {p.members.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="font-semibold">{m.user.name}</span>
                    <span className="block text-xs text-graphite">{m.projectRole ?? ROLE_LABELS[m.user.role]} · {m.user.publicId}</span>
                  </span>
                  <form action={removeMember.bind(null, id, m.userId)}>
                    <button type="submit" className="min-h-10 text-xs font-semibold text-signal-ink underline underline-offset-4" aria-label={`Remove ${m.user.name}`}>
                      Remove
                    </button>
                  </form>
                </li>
              ))}
              {!p.members.length && <li className="py-2 text-sm text-graphite">No team members yet. The project lead can always see it.</li>}
            </ul>
            {addable.length > 0 ? (
              <ActionForm action={addMember.bind(null, id)} submitLabel="Add to team" variant="outline" className="mt-4 border-t border-line pt-4">
                <SelectField name="userId" label="Person" required defaultValue="" options={[{ value: "", label: "Choose…" }, ...addable.map((u) => ({ value: u.id, label: `${u.name} · ${ROLE_LABELS[u.role]}` }))]} />
                <TextField name="projectRole" label="Role on this project" placeholder="e.g. Backend developer" />
              </ActionForm>
            ) : (
              <p className="mt-4 text-sm text-graphite">Everyone on the team is already on this project. Invite more people from Team.</p>
            )}
            <p className="mt-3 text-xs text-graphite">Removing someone unassigns their open tasks.</p>
          </Panel>
          {access.archive && p.archivedAt && (
            <div className="rounded-card border border-line bg-surface p-5">
              <p className="text-sm font-semibold">This project is archived.</p>
              <p className="mt-1 text-sm text-graphite">It is hidden from the team and the client.</p>
              <form action={restoreProject.bind(null, id)} className="mt-3">
                <button type="submit" className="min-h-10 rounded-lg border border-ink px-4 text-sm font-semibold hover:bg-ink hover:text-paper">
                  Restore project
                </button>
              </form>
            </div>
          )}
          {access.archive && !p.archivedAt && (
            <details className="rounded-card border border-line bg-surface p-5">
              <summary className="cursor-pointer text-sm font-semibold text-signal-ink">Archive project</summary>
              <ActionForm action={archiveProject.bind(null, id)} submitLabel="Archive project" variant="outline" className="mt-4">
                <label className="flex items-start gap-3 text-sm">
                  <input type="checkbox" name="confirm" className="mt-0.5 size-5 accent-signal-ink" />
                  <span>Hide it from the team and the client. Nothing is deleted and its ID stays reserved.</span>
                </label>
              </ActionForm>
            </details>
          )}
          {access.archive && me.permissions.has("projects.delete") && (
            <details className="rounded-card border border-danger-line bg-surface p-5">
              <summary className="cursor-pointer text-sm font-semibold text-signal-ink">Delete project permanently</summary>
              <ActionForm action={deleteProject.bind(null, id)} submitLabel="Delete forever" variant="outline" className="mt-4">
                <p className="text-sm text-graphite">
                  Deletes the project with its milestones, tasks, comments, updates, deliverables and files. Draft invoices are deleted; expenses are kept. Projects with issued invoices can only be archived. This can&apos;t be undone, and {p.publicId} is never reused.
                </p>
                <TextField name="confirmId" label={`Type ${p.publicId} to confirm`} placeholder={p.publicId} required />
              </ActionForm>
            </details>
          )}
        </div>
      </div>
    </PageBody>
  );
}
