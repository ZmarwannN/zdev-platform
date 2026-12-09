import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState, PageBody, PageHeader } from "@/components/portal/page";
import { ButtonLink } from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { projectScope } from "@/lib/projects/access";
import { fmtDate } from "@/lib/projects/labels";
import { getActor } from "@/lib/projects/load";
import { ProgressBar, ProjectStatusBadge } from "./ui";

export const metadata = { title: "Projects" };

const groups = {
  active: { label: "Active", where: { status: { notIn: ["COMPLETED", "CANCELLED"] as ("COMPLETED" | "CANCELLED")[] } } },
  done: { label: "Completed", where: { status: "COMPLETED" as const } },
  all: { label: "All", where: {} },
};

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const me = await requireUser();
  const actor = await getActor(me);
  const can = (p: Parameters<typeof me.permissions.has>[0]) => me.permissions.has(p);
  if (!can("projects.manage_all") && !can("projects.view_assigned") && !can("projects.manage_assigned") && !can("client_portal.access")) notFound();
  const { show } = await searchParams;
  const key = (Object.keys(groups) as (keyof typeof groups)[]).find((k) => k === show) ?? "active";
  const projects = await db.project.findMany({
    where: { AND: [projectScope(actor), groups[key].where, ...(key === "all" ? [] : [{ archivedAt: null }])] },
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    include: { organization: { select: { companyName: true } }, manager: { select: { name: true } }, _count: { select: { tasks: true } } },
  });
  const client = me.role === "CLIENT";
  return (
    <PageBody>
      <PageHeader
        eyebrow={client ? "Your portal" : "Work"}
        title={client ? "Your projects" : "Projects"}
        description={client ? "Everything Z.Dev is building for you." : can("projects.manage_all") ? "Every project at Z.Dev." : "Projects you lead or work on."}
        actions={can("projects.create") ? <ButtonLink href="/portal/projects/new" variant="dark">New project</ButtonLink> : undefined}
      />
      <div role="group" aria-label="Filter projects" className="mt-6 flex gap-2">
        {(Object.keys(groups) as (keyof typeof groups)[]).map((k) => (
          <Link
            key={k}
            href={k === "active" ? "/portal/projects" : `/portal/projects?show=${k}`}
            aria-current={key === k ? "page" : undefined}
            className={`flex min-h-10 items-center rounded-full border px-4 text-sm font-medium ${key === k ? "border-ink bg-ink text-paper" : "border-line-strong bg-surface"}`}
          >
            {groups[k].label}
          </Link>
        ))}
      </div>
      <div className="mt-5">
        {projects.length ? (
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
