import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/portal/form";
import { AutoSubmitSelect } from "@/components/portal/auto-submit-select";
import { Badge, PageBody } from "@/components/portal/page";
import { MonthCalendar, parseMonth, pickView, Timeline, ViewSwitcher } from "@/components/portal/views";
import { canUpdateTask } from "@/lib/projects/access";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { fmtDate, options, PRIORITY, TASK_STATUS } from "@/lib/projects/labels";
import { loadProjectAccess } from "@/lib/projects/load";
import { projectTeam } from "@/lib/projects/team";
import { TASK_STATUSES } from "@/lib/validation/projects";
import { quickTaskStatus, saveTask } from "../../actions";
import { TaskFields } from "../../task-fields";
import { projectTabs, ProjectHeader } from "../../ui";

// New tasks assigned to the AI teammate start work after the response; give it time.
export const maxDuration = 300;

const VIEWS = [
  { key: "board", label: "Board" },
  { key: "list", label: "List" },
  { key: "timeline", label: "Timeline" },
  { key: "calendar", label: "Calendar" },
] as const;
type View = (typeof VIEWS)[number]["key"];
type Search = { mine?: string; view?: string; month?: string };

export default async function TaskBoardPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  const me = await requireUser();
  const { id } = await params;
  const loaded = await loadProjectAccess(me, id);
  if (!loaded || loaded.access.asClient) notFound();
  const { access, project, actor } = loaded;
  const sp = await searchParams;
  const { mine } = sp;
  const view: View = pickView(VIEWS, sp.view, "board");
  const base = `/portal/projects/${id}/tasks`;
  const qs = (patch: Partial<Search>) => {
    const next = new URLSearchParams();
    const merged = { mine, view: view === "board" ? undefined : view, month: sp.month, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) next.set(k, v);
    const str = next.toString();
    return `${base}${str ? `?${str}` : ""}`;
  };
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
          <Link href={qs({ mine: undefined })} aria-current={mine !== "1" ? "page" : undefined} className={`flex min-h-10 items-center rounded-full border px-4 text-sm font-medium ${mine !== "1" ? "border-ink bg-ink text-paper" : "border-line-strong bg-surface"}`}>All tasks</Link>
          <Link href={qs({ mine: "1" })} aria-current={mine === "1" ? "page" : undefined} className={`flex min-h-10 items-center rounded-full border px-4 text-sm font-medium ${mine === "1" ? "border-ink bg-ink text-paper" : "border-line-strong bg-surface"}`}>Assigned to me</Link>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-graphite">{tasks.length} task{tasks.length === 1 ? "" : "s"} · {project.progress}% done</p>
          <ViewSwitcher views={VIEWS} current={view} href={(v) => qs({ view: v === "board" ? undefined : v })} />
        </div>
      </div>

      {access.manageTasks && (
        <details className="mt-5 rounded-card border border-dashed border-line-strong bg-surface p-5">
          <summary className="cursor-pointer font-semibold">Add task</summary>
          <ActionForm action={saveTask.bind(null, id, null)} submitLabel="Create task" className="mt-4">
            <TaskFields team={team} milestones={milestones} prefix="new" />
          </ActionForm>
        </details>
      )}

      {view === "list" ? (
        <div className="mt-6 overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-line text-left font-mono text-[11px] uppercase tracking-wide text-graphite">
              <tr>
                <th className="px-4 py-3 font-medium">Task</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-3 py-3 font-medium">Assignee</th>
                <th className="px-3 py-3 font-medium">Priority</th>
                <th className="px-3 py-3 font-medium">Milestone</th>
                <th className="px-3 py-3 font-medium">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {tasks.map((t) => {
                const overdue = t.dueDate && t.dueDate < today && t.status !== "DONE";
                return (
                  <tr key={t.id} className="hover:bg-paper/60">
                    <td className="px-4 py-3">
                      <Link href={`${base}/${t.id}`} className="font-semibold hover:underline">
                        {t.title}
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      {canUpdateTask(actor, access, t) ? (
                        <AutoSubmitSelect action={quickTaskStatus.bind(null, t.id)} name="status" defaultValue={t.status} options={options(TASK_STATUS)} label={`Status of ${t.title}`} />
                      ) : (
                        TASK_STATUS[t.status].label
                      )}
                    </td>
                    <td className="px-3 py-3">{t.assignee?.name ?? "Unassigned"}</td>
                    <td className="px-3 py-3">{PRIORITY[t.priority].label}</td>
                    <td className="max-w-48 truncate px-3 py-3 text-graphite">{t.milestone?.title ?? "—"}</td>
                    <td className={`whitespace-nowrap px-3 py-3 ${overdue ? "font-semibold text-signal-ink" : ""}`}>{fmtDate(t.dueDate)}</td>
                  </tr>
                );
              })}
              {!tasks.length && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-graphite">
                    No tasks yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : view === "timeline" ? (
        <div className="mt-6">
          <Timeline
            empty="Give tasks due dates to see them on the timeline. Bars run from when a task was created to its due date."
            items={tasks.map((t) => ({
              id: t.id,
              label: t.title,
              sub: `${TASK_STATUS[t.status].label} · ${t.assignee?.name ?? "Unassigned"}`,
              start: t.dueDate ? t.createdAt : null,
              end: t.dueDate,
              href: `${base}/${t.id}`,
              tone: t.status === "DONE" ? "good" : t.dueDate && t.dueDate < today ? "signal" : t.status === "TODO" ? "muted" : "ink",
            }))}
          />
        </div>
      ) : view === "calendar" ? (
        <div className="mt-6">
          <MonthCalendar
            {...parseMonth(sp.month)}
            monthHref={(m) => qs({ month: m })}
            events={tasks
              .filter((t) => t.dueDate)
              .map((t) => ({
                id: t.id,
                date: t.dueDate!,
                label: t.title,
                href: `${base}/${t.id}`,
                tone: t.status === "DONE" ? ("good" as const) : t.dueDate! < today ? ("signal" as const) : ("ink" as const),
                kind: TASK_STATUS[t.status].label,
              }))}
          />
        </div>
      ) : (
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
                        {canUpdateTask(actor, access, t) && (
                          <div className="mt-1">
                            <AutoSubmitSelect action={quickTaskStatus.bind(null, t.id)} name="status" defaultValue={t.status} options={options(TASK_STATUS)} label={`Move ${t.title}`} />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
      )}
    </PageBody>
  );
}
