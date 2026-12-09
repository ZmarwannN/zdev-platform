import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, EmptyState, PageBody, PageHeader } from "@/components/portal/page";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { fmtDate, PRIORITY, TASK_STATUS } from "@/lib/projects/labels";

export const metadata = { title: "My tasks" };

export default async function MyTasksPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const me = await requireUser();
  if (me.role === "CLIENT" || !me.permissions.has("tasks.update_own")) notFound();
  const { done } = await searchParams;
  const showDone = done === "1";
  // Only tasks on projects the person is still part of (or all, for people who manage every project).
  const scope = me.permissions.has("projects.manage_all")
    ? { archivedAt: null }
    : { archivedAt: null, OR: [{ managerId: me.id }, { members: { some: { userId: me.id } } }] };
  const tasks = await db.task.findMany({
    where: { assigneeId: me.id, status: showDone ? "DONE" : { not: "DONE" }, project: scope },
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "desc" }],
    take: 200,
    include: { project: { select: { id: true, name: true, publicId: true } } },
  });
  const today = new Date();
  return (
    <PageBody>
      <PageHeader eyebrow="Work" title="My tasks" description="Everything assigned to you, soonest due first." />
      <div className="mt-6 flex gap-2">
        <Link href="/portal/tasks" aria-current={!showDone ? "page" : undefined} className={`flex min-h-10 items-center rounded-full border px-4 text-sm font-medium ${!showDone ? "border-ink bg-ink text-paper" : "border-line-strong bg-surface"}`}>Open</Link>
        <Link href="/portal/tasks?done=1" aria-current={showDone ? "page" : undefined} className={`flex min-h-10 items-center rounded-full border px-4 text-sm font-medium ${showDone ? "border-ink bg-ink text-paper" : "border-line-strong bg-surface"}`}>Done</Link>
      </div>
      <div className="mt-5">
        {tasks.length ? (
          <ul className="divide-y divide-line rounded-card border border-line bg-surface">
            {tasks.map((t) => {
              const overdue = t.dueDate && t.dueDate < today && t.status !== "DONE";
              return (
                <li key={t.id}>
                  <Link href={`/portal/projects/${t.project.id}/tasks/${t.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 hover:bg-paper">
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold">{t.title}</span>
                      <span className="block text-xs text-graphite">{t.project.name} · {t.project.publicId}</span>
                    </span>
                    {(t.priority === "HIGH" || t.priority === "URGENT") && <Badge tone="signal">{PRIORITY[t.priority].label}</Badge>}
                    <Badge tone={TASK_STATUS[t.status].tone}>{TASK_STATUS[t.status].label}</Badge>
                    <span className={`w-28 text-right text-sm ${overdue ? "font-semibold text-signal-ink" : "text-graphite"}`}>{t.dueDate ? fmtDate(t.dueDate) : "No due date"}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title={showDone ? "Nothing finished yet" : "You're all caught up"} body={showDone ? undefined : "New tasks assigned to you appear here."} />
        )}
      </div>
    </PageBody>
  );
}
