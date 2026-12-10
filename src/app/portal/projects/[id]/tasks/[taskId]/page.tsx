import Link from "next/link";
import { notFound } from "next/navigation";
import { SelectField, TextArea } from "@/components/portal/fields";
import { ActionForm } from "@/components/portal/form";
import { Badge, PageBody, Panel } from "@/components/portal/page";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { canUpdateTask } from "@/lib/projects/access";
import { fmtDate, options, PRIORITY, TASK_STATUS } from "@/lib/projects/labels";
import { loadProjectAccess } from "@/lib/projects/load";
import { projectTeam } from "@/lib/projects/team";
import { addTaskComment, deleteTask, saveTask, setTaskStatus } from "../../../actions";
import { TaskFields } from "../../../task-fields";
import { Meta } from "../../../ui";

export default async function TaskPage({ params }: { params: Promise<{ id: string; taskId: string }> }) {
  const me = await requireUser();
  const { id, taskId } = await params;
  const loaded = await loadProjectAccess(me, id);
  if (!loaded || loaded.access.asClient || !/^[0-9a-f-]{36}$/i.test(taskId)) notFound();
  const { access, actor, project } = loaded;
  const t = await db.task.findFirst({
    where: { id: taskId, projectId: id },
    include: {
      assignee: { select: { name: true } },
      milestone: { select: { title: true } },
      comments: { orderBy: { createdAt: "asc" }, include: { author: { select: { name: true, publicId: true } } } },
    },
  });
  if (!t) notFound();
  const canEdit = access.manageTasks;
  const canMove = canUpdateTask(actor, access, t);
  const { team, milestones } = canEdit ? await projectTeam(id) : { team: [], milestones: [] };
  return (
    <PageBody>
      <Link href={`/portal/projects/${id}/tasks`} className="text-sm font-medium text-graphite hover:text-ink">← {project.name} tasks</Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-3 border-b border-line pb-6">
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-signal-ink">{project.publicId} · Task</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight">{t.title}</h1>
        </div>
        <Badge tone={TASK_STATUS[t.status].tone}>{TASK_STATUS[t.status].label}</Badge>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0 space-y-6">
          {canEdit ? (
            <Panel title="Task">
              <ActionForm action={saveTask.bind(null, id, t.id)}>
                <TaskFields t={t} team={team} milestones={milestones} prefix="t" />
              </ActionForm>
            </Panel>
          ) : (
            <Panel title="Details">
              <p className="whitespace-pre-line text-sm leading-relaxed">{t.description ?? "No details."}</p>
            </Panel>
          )}
          <Panel title={`Comments (${t.comments.length})`}>
            {t.comments.length > 0 && (
              <ul className="mb-5 space-y-4">
                {t.comments.map((c) => (
                  <li key={c.id}>
                    <p className="text-xs text-graphite">
                      <span className="font-semibold text-ink">{c.author.name}</span> · {c.createdAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-sm">{c.body}</p>
                  </li>
                ))}
              </ul>
            )}
            <ActionForm action={addTaskComment.bind(null, t.id)} submitLabel="Add comment" variant="outline">
              <TextArea name="body" label="Comment" required rows={3} hint="Internal to the Z.Dev team. Clients don't see task comments." />
            </ActionForm>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Summary">
            <Meta
              items={[
                ["Assignee", t.assignee?.name ?? "Unassigned"],
                ["Priority", PRIORITY[t.priority].label],
                ["Due", fmtDate(t.dueDate)],
                ["Estimate", t.estimateHours != null ? `${t.estimateHours} h` : "—"],
                ["Milestone", t.milestone?.title ?? "—"],
                ["Created", fmtDate(t.createdAt)],
              ]}
            />
          </Panel>
          {canMove && !canEdit && (
            <Panel title="Update status">
              <ActionForm action={setTaskStatus.bind(null, t.id)} submitLabel="Update status">
                <SelectField name="status" label="Status" required defaultValue={t.status} options={options(TASK_STATUS)} />
              </ActionForm>
            </Panel>
          )}
          {canEdit && (
            <details className="rounded-card border border-line bg-surface p-5">
              <summary className="cursor-pointer text-sm font-semibold text-signal-ink">Delete task</summary>
              <ActionForm action={deleteTask.bind(null, t.id)} submitLabel="Delete task" variant="outline" className="mt-4">
                <label className="flex items-start gap-3 text-sm">
                  <input type="checkbox" name="confirm" className="mt-0.5 size-5 accent-signal-ink" />
                  <span>Delete this task and its comments. This is recorded in the audit log.</span>
                </label>
              </ActionForm>
            </details>
          )}
        </div>
      </div>
    </PageBody>
  );
}
