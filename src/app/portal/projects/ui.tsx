import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/portal/page";
import type { ProjectStatus } from "@/generated/prisma/enums";
import { PROJECT_STATUS } from "@/lib/projects/labels";

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs text-graphite">
        <span>{label ?? "Progress"}</span>
        <span className="font-mono text-ink">{value}%</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? "Progress"}>
        <div className="h-full rounded-full bg-signal" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  return <Badge tone={PROJECT_STATUS[status].tone}>{PROJECT_STATUS[status].label}</Badge>;
}

type Tab = { href: string; label: string };

/** Header and section tabs shared by every page of one project. */
export function ProjectHeader({
  project,
  tabs,
  current,
  aside,
}: {
  project: { id: string; publicId: string; name: string; status: ProjectStatus; organization?: { companyName: string } | null };
  tabs: Tab[];
  current: string;
  aside?: ReactNode;
}) {
  return (
    <div className="border-b border-line">
      <Link href="/portal/projects" className="text-sm font-medium text-graphite hover:text-ink">← Projects</Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-signal-ink">{project.publicId}</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{project.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-graphite">
            <ProjectStatusBadge status={project.status} />
            {project.organization?.companyName ?? "Internal project"}
          </p>
        </div>
        {aside}
      </div>
      {tabs.length > 1 && (
        <nav aria-label="Project sections" className="-mb-px mt-5 flex gap-1 overflow-x-auto">
          {tabs.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              aria-current={current === t.href ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center border-b-2 px-3 text-sm font-semibold ${current === t.href ? "border-signal text-ink" : "border-transparent text-graphite hover:text-ink"}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}

export function projectTabs(id: string, access: { manage: boolean; asClient: boolean }) {
  if (access.asClient) return [{ href: `/portal/projects/${id}`, label: "Overview" }];
  const tabs = [
    { href: `/portal/projects/${id}`, label: "Overview" },
    { href: `/portal/projects/${id}/tasks`, label: "Tasks" },
  ];
  if (access.manage) tabs.push({ href: `/portal/projects/${id}/settings`, label: "Settings & team" });
  return tabs;
}

export function Meta({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs text-graphite">{k}</dt>
          <dd className="font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
