import Link from "next/link";
import { Badge, PageBody, PageHeader, Panel } from "@/components/portal/page";
import { ButtonLink } from "@/components/ui";
import { type CurrentUser, requireUser } from "@/lib/auth/dal";
import { projectScope } from "@/lib/projects/access";
import { getActor } from "@/lib/projects/load";
import { ProgressBar, ProjectStatusBadge } from "./projects/ui";
import { formatMoney, getCompanyStats, getSetupChecklist } from "@/lib/dashboard";
import { db } from "@/lib/db";

function Stat({ label, value, href, tone }: { label: string; value: string | number; href?: string; tone?: "signal" }) {
  const body = (
    <>
      <p className="text-xs font-medium text-graphite">{label}</p>
      <p
        className={`mt-auto pt-2 font-display font-extrabold tabular-nums tracking-tight ${String(value).length > 7 ? "text-2xl sm:text-3xl" : "text-3xl"} ${tone === "signal" ? "text-signal-ink" : ""}`}
      >
        {value}
      </p>
    </>
  );
  const cls = "flex min-h-28 flex-col rounded-card border border-line bg-surface p-4 sm:p-5";
  return href ? (
    <Link href={href} className={`${cls} transition hover:border-ink`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

async function OwnerDashboard({ name }: { name: string }) {
  const [s, setup, inquiries] = await Promise.all([
    getCompanyStats(),
    getSetupChecklist(),
    db.inquiry.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  const remaining = setup.filter((i) => !i.done);
  return (
    <>
      <PageHeader eyebrow="Owner dashboard" title={`Welcome back, ${name.split(" ")[0]}`} description="Live figures from across Z.Dev." />
      <div className="stagger mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        <Stat label="Active projects" value={s.active} />
        <Stat label="Completed projects" value={s.completed} />
        <Stat label="Pending projects" value={s.pending} />
        <Stat label="Clients" value={s.clients} />
        <Stat label="Employees" value={s.employees} />
        <Stat label="New inquiries" value={s.newInquiries} href="/portal/inquiries" tone={s.newInquiries ? "signal" : undefined} />
        <Stat label="Tasks in progress" value={s.tasksInProgress} />
        <Stat label="Overdue tasks" value={s.overdueTasks} tone={s.overdueTasks ? "signal" : undefined} />
        <Stat label="Revenue this month" value={formatMoney(s.monthlyRevenue)} />
        <Stat label="Outstanding payments" value={formatMoney(s.outstanding)} />
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Panel
          title="Latest inquiries"
          actions={
            <Link href="/portal/inquiries" className="text-xs font-semibold hover:text-signal-ink">
              View all
            </Link>
          }
        >
          {inquiries.length ? (
            <ul className="-my-2 divide-y divide-line">
              {inquiries.map((q) => (
                <li key={q.id}>
                  <Link href={`/portal/inquiries/${q.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 hover:text-signal-ink">
                    <span className="font-semibold">{q.name}</span>
                    <span className="text-sm text-graphite">{q.projectType}</span>
                    {q.status === "NEW" && <Badge tone="signal">New</Badge>}
                    <span className="ml-auto text-xs text-graphite">{q.createdAt.toLocaleDateString("en-GB")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-graphite">No inquiries yet. They arrive here from the website&apos;s contact form.</p>
          )}
        </Panel>

        <div className="space-y-6">
          {remaining.length > 0 && (
            <Panel title={`Finish setting up (${setup.length - remaining.length}/${setup.length})`}>
              <ul className="space-y-2">
                {setup.map((i) => (
                  <li key={i.label}>
                    <Link href={i.href} className="flex items-start gap-3 text-sm hover:text-signal-ink">
                      <span
                        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border text-[11px] ${i.done ? "border-ink bg-ink text-paper" : "border-line-strong"}`}
                        aria-hidden="true"
                      >
                        {i.done ? "✓" : ""}
                      </span>
                      <span className={i.done ? "text-graphite line-through" : ""}>{i.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <Panel title="Upcoming deadlines (14 days)">
            {s.upcoming.length ? (
              <ul className="space-y-2 text-sm">
                {s.upcoming.map((m) => (
                  <li key={m.id} className="flex justify-between gap-3">
                    <Link href={`/portal/projects/${m.projectId}`} className="hover:text-signal-ink">
                      {m.title} <span className="font-mono text-xs text-graphite">{m.project.publicId}</span>
                    </Link>
                    <span className="text-graphite">{m.dueDate?.toLocaleDateString("en-GB")}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-graphite">No milestones due in the next two weeks.</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

async function MemberDashboard({ user }: { user: CurrentUser }) {
  const scope = projectScope(user);
  const [tasks, projects] = await Promise.all([
    db.task.findMany({
      where: { assigneeId: user.id, status: { not: "DONE" }, project: { AND: [scope, { archivedAt: null }] } },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }],
      take: 8,
      include: { project: { select: { id: true, name: true } } },
    }),
    db.project.findMany({
      where: { AND: [scope, { archivedAt: null, status: { notIn: ["COMPLETED", "CANCELLED"] } }] },
      orderBy: { dueDate: { sort: "asc", nulls: "last" } },
      take: 6,
      select: { id: true, name: true, publicId: true, progress: true, dueDate: true },
    }),
  ]);
  return (
    <>
      <PageHeader title={`Welcome, ${user.name.split(" ")[0]}`} description="Your assigned work across Z.Dev projects." />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="My open tasks" actions={<Link href="/portal/tasks" className="text-xs font-semibold hover:text-signal-ink">View all</Link>}>
          {tasks.length ? (
            <ul className="-my-1 divide-y divide-line">
              {tasks.map((t) => (
                <li key={t.id}>
                  <Link href={`/portal/projects/${t.project.id}/tasks/${t.id}`} className="flex justify-between gap-3 py-2.5 text-sm hover:text-signal-ink">
                    <span>
                      {t.title} <span className="text-graphite">· {t.project.name}</span>
                    </span>
                    <span className="shrink-0 text-graphite">{t.dueDate?.toLocaleDateString("en-GB") ?? "No due date"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-graphite">Nothing assigned to you yet.</p>
          )}
        </Panel>
        <Panel title="My projects" actions={<Link href="/portal/projects" className="text-xs font-semibold hover:text-signal-ink">View all</Link>}>
          {projects.length ? (
            <ul className="space-y-4">
              {projects.map((p) => (
                <li key={p.id}>
                  <Link href={`/portal/projects/${p.id}`} className="block hover:text-signal-ink">
                    <span className="text-sm font-semibold">{p.name}</span>
                    <span className="ml-2 font-mono text-xs text-graphite">{p.publicId}</span>
                  </Link>
                  <div className="mt-1.5"><ProgressBar value={p.progress} /></div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-graphite">You&apos;re not on any active project yet.</p>
          )}
        </Panel>
      </div>
    </>
  );
}

async function ClientDashboard({ user }: { user: CurrentUser }) {
  const actor = await getActor(user);
  const projects = await db.project.findMany({
    where: projectScope(actor),
    orderBy: [{ status: "asc" }, { dueDate: { sort: "asc", nulls: "last" } }],
    select: {
      id: true,
      name: true,
      publicId: true,
      status: true,
      progress: true,
      dueDate: true,
      _count: {
        select: {
          deliverables: { where: { status: "SUBMITTED" } },
          milestones: { where: { status: "AWAITING_APPROVAL", requiresClientApproval: true } },
        },
      },
    },
  });
  const waiting = projects.reduce((n, p) => n + p._count.deliverables + p._count.milestones, 0);
  return (
    <>
      <PageHeader eyebrow="Client portal" title={`Welcome, ${user.name.split(" ")[0]}`} description="Follow your projects, approve work and request changes." />
      {waiting > 0 && (
        <p role="status" className="mt-6 rounded-lg border border-signal/40 bg-signal-soft px-4 py-3 text-sm font-semibold text-signal-ink">
          {waiting} item{waiting === 1 ? " is" : "s are"} waiting for your review.
        </p>
      )}
      <div className="mt-6">
        {projects.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {projects.map((p) => {
              const n = p._count.deliverables + p._count.milestones;
              return (
                <li key={p.id}>
                  <Link href={`/portal/projects/${p.id}`} className="block rounded-card border border-line bg-surface p-5 transition hover:border-ink">
                    <div className="flex items-start justify-between gap-3">
                      <span className="font-mono text-xs text-graphite">{p.publicId}</span>
                      <ProjectStatusBadge status={p.status} />
                    </div>
                    <p className="mt-2 font-display text-lg font-bold">{p.name}</p>
                    <div className="mt-4"><ProgressBar value={p.progress} /></div>
                    <p className="mt-3 text-xs text-graphite">
                      Due {p.dueDate?.toLocaleDateString("en-GB") ?? "to be agreed"}
                      {n > 0 && <span className="font-semibold text-signal-ink"> · {n} to review</span>}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <Panel>
            <p className="text-sm text-graphite">When Z.Dev starts work for you, your projects appear here.</p>
            <ButtonLink href="/" variant="outline" className="mt-4">Back to website</ButtonLink>
          </Panel>
        )}
      </div>
    </>
  );
}

export default async function DashboardPage() {
  const user = await requireUser();
  return (
    <PageBody>
      {user.permissions.has("dashboard.company") ? (
        <OwnerDashboard name={user.name} />
      ) : user.role === "CLIENT" ? (
        <ClientDashboard user={user} />
      ) : (
        <MemberDashboard user={user} />
      )}
    </PageBody>
  );
}
