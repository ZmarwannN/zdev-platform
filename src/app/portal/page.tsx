import Link from "next/link";
import { Badge, PageBody, PageHeader, Panel } from "@/components/portal/page";
import { ButtonLink } from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { formatMoney, getCompanyStats, getSetupChecklist } from "@/lib/dashboard";
import { db } from "@/lib/db";

function Stat({ label, value, href, tone }: { label: string; value: string | number; href?: string; tone?: "signal" }) {
  const body = (
    <>
      <p className="text-xs font-medium text-graphite">{label}</p>
      <p className={`mt-2 font-display text-3xl font-extrabold tracking-tight ${tone === "signal" ? "text-signal-ink" : ""}`}>{value}</p>
    </>
  );
  const cls = "block rounded-card border border-line bg-surface p-4 sm:p-5";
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
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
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

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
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
                    <span>
                      {m.title} <span className="font-mono text-xs text-graphite">{m.project.publicId}</span>
                    </span>
                    <span className="text-graphite">{m.dueDate?.toLocaleDateString("en-GB")}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-graphite">No milestones due. Projects arrive in Phase 4.</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

async function MemberDashboard({ id, name }: { id: string; name: string }) {
  const tasks = await db.task.findMany({
    where: { assigneeId: id, status: { not: "DONE" } },
    orderBy: [{ dueDate: "asc" }],
    take: 10,
    include: { project: { select: { name: true } } },
  });
  return (
    <>
      <PageHeader title={`Welcome, ${name.split(" ")[0]}`} description="Your assigned work across Z.Dev projects." />
      <div className="mt-6">
        <Panel title="My open tasks">
          {tasks.length ? (
            <ul className="divide-y divide-line">
              {tasks.map((t) => (
                <li key={t.id} className="flex justify-between gap-3 py-2.5 text-sm">
                  <span>
                    {t.title} <span className="text-graphite">· {t.project.name}</span>
                  </span>
                  <span className="text-graphite">{t.dueDate?.toLocaleDateString("en-GB") ?? "No due date"}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-graphite">Nothing assigned to you yet.</p>
          )}
        </Panel>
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
        <>
          <PageHeader title={`Welcome, ${user.name.split(" ")[0]}`} description="Your project portal." />
          <p className="mt-6 text-sm text-graphite">Your projects, milestones and invoices will appear here.</p>
          <ButtonLink href="/" variant="outline" className="mt-4">Back to website</ButtonLink>
        </>
      ) : (
        <MemberDashboard id={user.id} name={user.name} />
      )}
    </PageBody>
  );
}
