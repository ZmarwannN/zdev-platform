import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, EmptyState, PageBody, PageHeader, Panel } from "@/components/portal/page";
import { requireUser } from "@/lib/auth/dal";
import { formatAmount } from "@/lib/finance/invoice";
import { fmtDate, PROJECT_STATUS } from "@/lib/projects/labels";
import { agingReport, allowedReports, projectsReport, revenueReport, workloadReport } from "@/lib/reports";
import { ProgressBar } from "../projects/ui";

export const metadata = { title: "Reports" };

function Export({ kind }: { kind: string }) {
  return (
    <a href={`/portal/reports/export?kind=${kind}`} className="text-xs font-semibold hover:text-signal-ink" download>
      Download CSV
    </a>
  );
}

const BUCKETS = ["current", "1-30", "31-60", "61-90", "90+"] as const;
const bucketLabel = { current: "Not yet due", "1-30": "1–30 days late", "31-60": "31–60 days", "61-90": "61–90 days", "90+": "Over 90 days" };

export default async function ReportsPage() {
  const me = await requireUser();
  const kinds = allowedReports(me);
  if (!kinds.length) notFound();
  const company = kinds.includes("revenue");
  const [revenue, aging, projects, workload] = await Promise.all([
    company ? revenueReport() : null,
    company ? agingReport() : null,
    projectsReport(me),
    workloadReport(me),
  ]);

  return (
    <PageBody>
      <PageHeader eyebrow="Business" title="Reports" description={company ? "Money, projects and team load across Z.Dev. Every table exports to CSV." : "Your projects and your team's workload."} />

      {revenue && (
        <Panel title="Revenue, last 12 months" actions={<Export kind="revenue" />} className="mt-6">
          {revenue.currencies.map((cur) => {
            const rows = revenue.rows.filter((r) => r.currency === cur);
            const max = Math.max(1, ...rows.map((r) => Math.max(r.invoiced, r.collected)));
            const total = rows.reduce((s, r) => s + r.collected, 0);
            return (
              <div key={cur} className="mb-6 last:mb-0">
                <p className="text-sm">
                  <span className="font-semibold">{formatAmount(total, cur)}</span> <span className="text-graphite">collected in {cur}</span>
                </p>
                <div className="mt-4 flex h-40 items-end gap-1.5 sm:gap-3" role="img" aria-label={`Monthly invoiced and collected in ${cur}`}>
                  {rows.map((r) => (
                    <div key={r.month} className="flex h-full flex-1 flex-col justify-end">
                      <div className="flex flex-1 items-end gap-0.5">
                        <div className="flex-1 rounded-t bg-line-strong" style={{ height: `${(r.invoiced / max) * 100}%` }} title={`Invoiced ${formatAmount(r.invoiced, cur)}`} />
                        <div className="flex-1 rounded-t bg-signal" style={{ height: `${(r.collected / max) * 100}%` }} title={`Collected ${formatAmount(r.collected, cur)}`} />
                      </div>
                      <p className="mt-1.5 text-center font-mono text-[10px] text-graphite">{r.month.slice(5)}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 flex gap-4 text-xs text-graphite">
                  <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-line-strong" />Invoiced</span>
                  <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-signal" />Collected</span>
                </p>
              </div>
            );
          })}
        </Panel>
      )}

      {aging && (
        <Panel title="Unpaid invoices by age" actions={<Export kind="aging" />} className="mt-6">
          {aging.length ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {BUCKETS.map((b) => {
                  const rows = aging.filter((r) => r.bucket === b);
                  const byCur = rows.reduce<Record<string, number>>((t, r) => ((t[r.currency] = (t[r.currency] ?? 0) + r.balance), t), {});
                  return (
                    <div key={b} className={`rounded-lg border p-3 ${b !== "current" && rows.length ? "border-signal/50 bg-signal-soft" : "border-line"}`}>
                      <p className="text-xs text-graphite">{bucketLabel[b]}</p>
                      <p className="mt-1 text-sm font-semibold">{Object.entries(byCur).map(([c, n]) => formatAmount(n, c)).join(" · ") || "—"}</p>
                    </div>
                  );
                })}
              </div>
              <ul className="mt-4 divide-y divide-line text-sm">
                {aging.map((r) => (
                  <li key={r.invoiceId} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                    <Link href={`/portal/finance/invoices/${r.invoiceId}`} className="w-28 font-mono text-xs font-semibold hover:text-signal-ink">{r.invoice}</Link>
                    <span className="min-w-0 flex-1">{r.client}</span>
                    <span className="text-graphite">Due {fmtDate(r.dueDate)}</span>
                    <span className="w-32 text-right font-mono">{formatAmount(r.balance, r.currency)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-graphite">Nothing unpaid.</p>
          )}
        </Panel>
      )}

      <Panel title="Active projects" actions={<Export kind="projects" />} className="mt-6">
        {projects.length ? (
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-line text-xs text-graphite">
                <tr>
                  <th className="px-5 py-2 font-medium">Project</th>
                  <th className="px-3 py-2 font-medium">Health</th>
                  <th className="w-40 px-3 py-2 font-medium">Progress</th>
                  <th className="px-3 py-2 font-medium">Due</th>
                  <th className="px-3 py-2 text-right font-medium">Open / overdue tasks</th>
                  {company && <th className="px-5 py-2 text-right font-medium">Budget · invoiced · spent</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {projects.map((p) => {
                  const m = p as typeof p & { currency?: string; budget?: number | null; invoiced?: number; spent?: number };
                  return (
                    <tr key={p.id}>
                      <td className="px-5 py-2.5">
                        <Link href={`/portal/projects/${p.id}`} className="font-semibold hover:text-signal-ink">{p.name}</Link>
                        <span className="block text-xs text-graphite">{p.client} · {PROJECT_STATUS[p.status].label}</span>
                      </td>
                      <td className="px-3 py-2.5"><Badge tone={p.health === "On track" ? "good" : p.health === "Watch" ? "info" : "signal"}>{p.health}</Badge></td>
                      <td className="px-3 py-2.5"><ProgressBar value={p.progress} label=" " /></td>
                      <td className="px-3 py-2.5 text-graphite">{fmtDate(p.dueDate)}</td>
                      <td className="px-3 py-2.5 text-right font-mono">{p.openTasks} / <span className={p.overdueTasks ? "text-signal-ink" : ""}>{p.overdueTasks}</span></td>
                      {company && m.currency && (
                        <td className="px-5 py-2.5 text-right font-mono text-xs">
                          {m.budget != null ? formatAmount(m.budget, m.currency) : "—"} · {formatAmount(m.invoiced ?? 0, m.currency)} ·{" "}
                          <span className={m.budget != null && (m.spent ?? 0) > m.budget ? "text-signal-ink" : ""}>{formatAmount(m.spent ?? 0, m.currency)}</span>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No active projects" />
        )}
      </Panel>

      <Panel title="Team workload" actions={<Export kind="workload" />} className="mt-6">
        {workload.length ? (
          <ul className="divide-y divide-line text-sm">
            {workload.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">{w.name}</span> <span className="font-mono text-xs text-graphite">{w.id}</span>
                </span>
                <span><span className="font-mono">{w.open}</span> <span className="text-graphite">open</span></span>
                <span><span className="font-mono">{w.inProgress}</span> <span className="text-graphite">in progress</span></span>
                <span className={w.overdue ? "text-signal-ink" : ""}><span className="font-mono">{w.overdue}</span> overdue</span>
                <span><span className="font-mono">{w.doneLast30}</span> <span className="text-graphite">done in 30 days</span></span>
                <span className="text-graphite">{w.estimateOpen ? `~${Math.round(w.estimateOpen)} h estimated` : ""}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-graphite">No assigned tasks yet.</p>
        )}
      </Panel>
    </PageBody>
  );
}
