import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/portal/form";
import { Badge, PageBody } from "@/components/portal/page";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { fmtDate, PRIORITY, TASK_STATUS } from "@/lib/projects/labels";
import { loadProjectAccess } from "@/lib/projects/load";
import { projectTeam } from "@/lib/projects/team";
import { TASK_STATUSES } from "@/lib/validation/projects";
import { saveTask } from "../../actions";
import { TaskFields } from "../../task-fields";
import { projectTabs, ProjectHeader } from "../../ui";

// New tasks assigned to the AI teammate start work after the response; give it time.
export const maxDuration = 300;

export default async function TaskBoardPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mine?: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const loaded = await loadProjectAccess(me, id);
  if (!loaded || loaded.access.asClient) notFound();
  const { access, project } = loaded;
  const { mine } = await searchParams;
  const [tasks, header, { team, milestones }] = await Promise.all([
    db.task.findMany({
      where: { projectId: id, ...(mine === "1" ? { assigneeId: me.id } : {}) },
      orderBy: [{ order: "asc" }, { dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
      include: { assignee: { select: { name: true } }, milestone: { select: { title: true } }, _count: { select: { comments: true } } },
    }),
    db.project.findUniqueOrThrow({ where: { id }, select: { id: true, publicId: true, name: true, status: true, organization: { select: { companyName: true } } } }),
    projectTeam(id),
  ]);
  const today = new Date();
  return (
    <PageBody>
      <ProjectHeader project={header} tabs={projectTabs(id, access)} current={`/portal/projects/${id}/tasks`} />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Link href={`/portal/projects/${id}/tasks`} aria-current={mine !== "1" ? "page" : undefined} className={`flex min-h-10 items-center rounded-full border px-4 text-sm font-medium ${mine !== "1" ? "border-ink bg-ink text-paper" : "border-line-strong bg-surface"}`}>All tasks</Link>
          <Link href={`/portal/projects/${id}/tasks?mine=1`} aria-current={mine === "1" ? "page" : undefined} className={`flex min-h-10 items-center rounded-full border px-4 text-sm font-medium ${mine === "1" ? "border-ink bg-ink text-paper" : "border-line-strong bg-surface"}`}>Assigned to me</Link>
        </div>
        <p className="text-sm text-graphite">{tasks.length} task{tasks.length === 1 ? "" : "s"} · {project.progress}% done</p>
      </div>

      {access.manageTasks && (
        <details className="mt-5 rounded-card border border-dashed border-line-strong bg-surface p-5">
          <summary className="cursor-pointer font-semibold">Add task</summary>
          <ActionForm action={saveTask.bind(null, id, null)} submitLabel="Create task" className="mt-4">
            <TaskFields team={team} milestones={milestones} prefix="new" />
          </ActionForm>
        </details>
      )}

      <div className="-mx-4 mt-6 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        <div className="grid min-w-[1000px] grid-cols-5 gap-3">
          {TASK_STATUSES.map((s) => {
            const col = tasks.filter((t) => t.status === s);
            return (
              <section key={s} aria-label={TASK_STATUS[s].label} className="rounded-card border border-line bg-paper p-3">
                <h2 className="flex items-center justify-between px-1 text-xs font-semibold uppercase tracking-wide text-graphite">
                  {TASK_STATUS[s].label}
                  <span className="font-mono">{col.length}</span>
                </h2>
                <ul className="mt-3 space-y-2">
                  {col.map((t) => {
                    const overdue = t.dueDate && t.dueDate < today && t.status !== "DONE";
                    return (
                      <li key={t.id}>
                        <Link href={`/portal/projects/${id}/tasks/${t.id}`} className="block rounded-lg border border-line bg-surface p-3 text-sm transition hover:border-ink">
                          <span className="font-semibold leading-snug">{t.title}</span>
                          <span className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-graphite">
                            {(t.priority === "HIGH" || t.priority === "URGENT") && <Badge tone="signal">{PRIORITY[t.priority].label}</Badge>}
                            <span>{t.assignee?.name ?? "Unassigned"}</span>
                            {t.dueDate && <span className={overdue ? "font-semibold text-signal-ink" : ""}>· {overdue ? "Overdue " : ""}{fmtDate(t.dueDate)}</span>}
                            {t._count.comments > 0 && <span>· {t._count.comments} comment{t._count.comments === 1 ? "" : "s"}</span>}
                          </span>
                          {t.milestone && <span className="mt-1 block truncate text-xs text-graphite">{t.milestone.title}</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </PageBody>
  );
}
