import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState, PageBody, PageHeader } from "@/components/portal/page";
import { AutoSubmitSelect } from "@/components/portal/auto-submit-select";
import { MonthCalendar, parseMonth, pickView, Timeline, ViewSwitcher, type CalendarEvent } from "@/components/portal/views";
import { ButtonLink } from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { projectScope } from "@/lib/projects/access";
import { fmtDate, options, PRIORITY, PROJECT_STATUS } from "@/lib/projects/labels";
import { getActor } from "@/lib/projects/load";
import { setProjectStatus } from "./actions";
import { ProgressBar, ProjectStatusBadge } from "./ui";

export const metadata = { title: "Projects" };

type Row = {
  id: string;
  publicId: string;
  name: string;
  status: keyof typeof PROJECT_STATUS;
  priority: keyof typeof PRIORITY;
  progress: number;
  dueDate: Date | null;
  archivedAt: Date | null;
  organization: { companyName: string } | null;
  manager: { name: string } | null;
  _count: { tasks: number };
};

function ProjectTable({ projects, client, manageable }: { projects: Row[]; client: boolean; manageable: Set<string> }) {
  const today = new Date();
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-surface">
      <table className="w-full min-w-[860px] text-sm">
        <thead className="border-b border-line text-left font-mono text-[11px] uppercase tracking-wide text-graphite">
          <tr>
            <th className="px-4 py-3 font-medium">Project</th>
            {!client && <th className="px-3 py-3 font-medium">Client</th>}
            <th className="px-3 py-3 font-medium">Lead</th>
            <th className="px-3 py-3 font-medium">Status</th>
            {!client && <th className="px-3 py-3 font-medium">Priority</th>}
            <th className="px-3 py-3 font-medium">Progress</th>
            <th className="px-3 py-3 font-medium">Due</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {projects.map((p) => {
            const overdue = p.dueDate && p.dueDate < today && p.status !== "COMPLETED" && p.status !== "CANCELLED";
            return (
              <tr key={p.id} className="hover:bg-paper/60">
                <td className="px-4 py-3">
                  <Link href={`/portal/projects/${p.id}`} className="font-semibold hover:underline">
                    {p.name}
                  </Link>
                  <span className="block font-mono text-xs text-graphite">
                    {p.publicId} · {p._count.tasks} task{p._count.tasks === 1 ? "" : "s"}
                    {p.archivedAt && " · Archived"}
                  </span>
                </td>
                {!client && <td className="px-3 py-3">{p.organization?.companyName ?? "Internal"}</td>}
                <td className="px-3 py-3">{p.manager?.name ?? "—"}</td>
                <td className="px-3 py-3">
                  {manageable.has(p.id) && !p.archivedAt ? (
                    <AutoSubmitSelect action={setProjectStatus.bind(null, p.id)} name="status" defaultValue={p.status} options={options(PROJECT_STATUS)} label={`Status of ${p.name}`} />
                  ) : (
                    <ProjectStatusBadge status={p.status} />
                  )}
                </td>
                {!client && <td className="px-3 py-3">{PRIORITY[p.priority].label}</td>}
                <td className="w-40 px-3 py-3">
                  <ProgressBar value={p.progress} />
                </td>
                <td className={`whitespace-nowrap px-3 py-3 ${overdue ? "font-semibold text-signal-ink" : ""}`}>{fmtDate(p.dueDate)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const groups = {
  active: { label: "Active", where: { status: { notIn: ["COMPLETED", "CANCELLED"] as ("COMPLETED" | "CANCELLED")[] } } },
  done: { label: "Completed", where: { status: "COMPLETED" as const } },
  all: { label: "All", where: {} },
  archived: { label: "Archived", where: { archivedAt: { not: null } } },
};

const VIEWS = [
  { key: "cards", label: "Cards" },
  { key: "list", label: "List" },
  { key: "timeline", label: "Timeline" },
  { key: "calendar", label: "Calendar" },
] as const;
type View = (typeof VIEWS)[number]["key"];

type Search = { show?: string; view?: string; month?: string; deleted?: string };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const me = await requireUser();
  const actor = await getActor(me);
  const can = (p: Parameters<typeof me.permissions.has>[0]) => me.permissions.has(p);
  if (!can("projects.manage_all") && !can("projects.view_assigned") && !can("projects.manage_assigned") && !can("client_portal.access")) notFound();
  const sp = await searchParams;
  const client = me.role === "CLIENT";
  const showArchived = can("projects.manage_all");
  const groupKeys = (Object.keys(groups) as (keyof typeof groups)[]).filter((k) => k !== "archived" || showArchived);
  const key = groupKeys.find((k) => k === sp.show) ?? "active";
  const view: View = pickView(VIEWS, sp.view, "cards");
  const projects = await db.project.findMany({
    where: { AND: [projectScope(actor), groups[key].where, ...(key === "all" || key === "archived" ? [] : [{ archivedAt: null }])] },
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    include: {
      organization: { select: { companyName: true } },
      manager: { select: { name: true } },
      _count: { select: { tasks: true } },
      milestones: view === "calendar" ? { where: { dueDate: { not: null } }, select: { id: true, title: true, dueDate: true, status: true } } : false,
    },
  });
  const qs = (patch: Partial<Search>) => {
    const next = new URLSearchParams();
    const merged = { show: key === "active" ? undefined : key, view: view === "cards" ? undefined : view, month: sp.month, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) next.set(k, v);
    const str = next.toString();
    return `/portal/projects${str ? `?${str}` : ""}`;
  };
  const manageable = new Set(
    can("projects.manage_all") ? projects.map((p) => p.id) : can("projects.manage_assigned") ? projects.filter((p) => p.managerId === me.id).map((p) => p.id) : [],
  );
  return (
    <PageBody>
      <PageHeader
        eyebrow={client ? "Your portal" : "Work"}
        title={client ? "Your projects" : "Projects"}
        description={client ? "Everything Z.Dev is building for you." : can("projects.manage_all") ? "Every project at Z.Dev." : "Projects you lead or work on."}
        actions={can("projects.create") ? <ButtonLink href="/portal/projects/new" variant="dark">New project</ButtonLink> : undefined}
      />
      {sp.deleted === "1" && <p role="status" className="mt-6 rounded-lg border border-line bg-surface px-4 py-3 text-sm">Project deleted.</p>}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <div role="group" aria-label="Filter projects" className="flex flex-wrap gap-2">
        {groupKeys.map((k) => (
          <Link
            key={k}
            href={qs({ show: k === "active" ? undefined : k })}
            aria-current={key === k ? "page" : undefined}
            className={`flex min-h-10 items-center rounded-full border px-4 text-sm font-medium ${key === k ? "border-ink bg-ink text-paper" : "border-line-strong bg-surface"}`}
          >
            {groups[k].label}
          </Link>
        ))}
      </div>
      <ViewSwitcher views={VIEWS} current={view} href={(v) => qs({ view: v === "cards" ? undefined : v })} />
      </div>
      <div className="mt-5">
        {projects.length && view === "list" ? (
          <ProjectTable projects={projects} client={client} manageable={manageable} />
        ) : projects.length && view === "timeline" ? (
          <Timeline
            empty="Add start and due dates to projects to see them on the timeline."
            items={projects.map((p) => ({
              id: p.id,
              label: p.name,
              sub: `${p.publicId} · ${client ? PROJECT_STATUS[p.status].label : (p.organization?.companyName ?? "Internal")}`,
              start: p.startDate ?? p.createdAt,
              end: p.dueDate,
              href: `/portal/projects/${p.id}`,
              tone: p.status === "COMPLETED" ? "good" : p.dueDate && p.dueDate < new Date() ? "signal" : "ink",
              progress: p.progress,
            }))}
          />
        ) : projects.length && view === "calendar" ? (
          <MonthCalendar
            {...parseMonth(sp.month)}
            monthHref={(m) => qs({ month: m })}
            events={projects.flatMap((p): CalendarEvent[] => [
              ...(p.startDate ? [{ id: `${p.id}-s`, date: p.startDate, label: `▶ ${p.name}`, href: `/portal/projects/${p.id}`, tone: "muted" as const, kind: "Start" }] : []),
              ...(p.dueDate ? [{ id: `${p.id}-d`, date: p.dueDate, label: p.name, href: `/portal/projects/${p.id}`, tone: "signal" as const, kind: "Project due" }] : []),
              ...(p.milestones ?? []).map((m) => ({
                id: m.id,
                date: m.dueDate!,
                label: `◆ ${m.title}`,
                href: `/portal/projects/${p.id}`,
                tone: (m.status === "APPROVED" || m.status === "DONE" ? "good" : "ink") as "good" | "ink",
                kind: "Milestone",
              })),
            ])}
          />
        ) : projects.length ? (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((p) => (
              <li key={p.id}>
                <Link href={`/portal/projects/${p.id}`} className="flex h-full flex-col rounded-card border border-line bg-surface p-5 transition hover:border-ink">
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-mono text-xs text-graphite">{p.publicId}</span>
                    <ProjectStatusBadge status={p.status} />
                  </div>
                  <h2 className="mt-2 font-display text-lg font-bold leading-snug">{p.name}</h2>
                  <p className="mt-1 text-sm text-graphite">
                    {client ? (p.manager ? `Led by ${p.manager.name}` : "Z.Dev team") : (p.organization?.companyName ?? "Internal")}
                    {p.archivedAt && " · Archived"}
                  </p>
                  <div className="mt-auto pt-5">
                    <ProgressBar value={p.progress} />
                    <p className="mt-3 text-xs text-graphite">Due {fmtDate(p.dueDate)}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title={client ? "No projects yet" : "No projects here"}
            body={client ? "When Z.Dev starts work for you, the project appears here." : can("projects.create") ? "Create a project to start planning milestones and tasks." : "Projects you're added to appear here."}
          />
        )}
      </div>
    </PageBody>
  );
}
