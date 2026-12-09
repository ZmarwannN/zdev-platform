import "server-only";
import type { CurrentUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { ageBucket, effectiveStatus } from "@/lib/finance/invoice";
import { projectScope } from "@/lib/projects/access";

// Report data, shared by the reports page and the CSV export. Company reports
// need reports.company; project managers with reports.assigned get project and
// workload reports for their own projects, without money.

export type ReportKind = "revenue" | "aging" | "projects" | "workload";

export function allowedReports(user: CurrentUser): ReportKind[] {
  if (user.permissions.has("reports.company")) return ["revenue", "aging", "projects", "workload"];
  if (user.permissions.has("reports.assigned")) return ["projects", "workload"];
  return [];
}

const monthKey = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;

/** Invoiced and collected per month and currency, for the last 12 months. */
export async function revenueReport(now = new Date()) {
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  const [payments, invoices] = await Promise.all([
    db.payment.findMany({ where: { paidAt: { gte: from } }, select: { amount: true, paidAt: true, invoice: { select: { currency: true } } } }),
    db.invoice.findMany({ where: { sentAt: { gte: from }, status: { not: "VOID" } }, select: { total: true, currency: true, sentAt: true } }),
  ]);
  const months = Array.from({ length: 12 }, (_, i) => monthKey(new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + i, 1))));
  const rows = new Map<string, { month: string; currency: string; invoiced: number; collected: number }>();
  const row = (month: string, currency: string) => {
    const k = `${month}|${currency}`;
    if (!rows.has(k)) rows.set(k, { month, currency, invoiced: 0, collected: 0 });
    return rows.get(k)!;
  };
  for (const p of payments) row(monthKey(p.paidAt), p.invoice.currency).collected += p.amount;
  for (const i of invoices) if (i.sentAt) row(monthKey(i.sentAt), i.currency).invoiced += i.total;
  const currencies = [...new Set([...rows.values()].map((r) => r.currency))];
  if (!currencies.length) currencies.push("USD");
  return { months, currencies, rows: months.flatMap((m) => currencies.map((c) => rows.get(`${m}|${c}`) ?? { month: m, currency: c, invoiced: 0, collected: 0 })) };
}

/** Unpaid balances by client and by how late they are. */
export async function agingReport(now = new Date()) {
  const open = await db.invoice.findMany({
    where: { status: { in: ["SENT", "PARTIALLY_PAID", "OVERDUE"] } },
    include: { payments: { select: { amount: true } }, organization: { select: { companyName: true } } },
    orderBy: { dueDate: "asc" },
  });
  return open
    .map((i) => {
      const paid = i.payments.reduce((s, p) => s + p.amount, 0);
      return {
        invoice: i.publicId,
        invoiceId: i.id,
        client: i.organization.companyName,
        currency: i.currency,
        dueDate: i.dueDate,
        balance: i.total - paid,
        bucket: ageBucket(i.dueDate, now),
        status: effectiveStatus(i, paid, now),
      };
    })
    .filter((r) => r.balance > 0);
}

/** Health of active projects. Money columns only for company reports. */
export async function projectsReport(user: CurrentUser, now = new Date()) {
  const withMoney = user.permissions.has("reports.company");
  const scope = withMoney ? {} : projectScope(user);
  const projects = await db.project.findMany({
    where: { AND: [scope, { archivedAt: null, status: { notIn: ["COMPLETED", "CANCELLED"] } }] },
    orderBy: { dueDate: { sort: "asc", nulls: "last" } },
    include: {
      organization: { select: { companyName: true } },
      manager: { select: { name: true } },
      tasks: { select: { status: true, dueDate: true } },
      // Money is loaded only for company reports.
      invoices: { where: withMoney ? { status: { notIn: ["DRAFT", "VOID"] } } : { id: { in: [] } }, select: { total: true, currency: true, payments: { select: { amount: true } } } },
      expenses: { where: withMoney ? {} : { id: { in: [] } }, select: { amount: true, currency: true } },
    },
  });
  return projects.map((p) => {
    const open = p.tasks.filter((t) => t.status !== "DONE");
    const overdue = open.filter((t) => t.dueDate && t.dueDate < now).length;
    const late = !!p.dueDate && p.dueDate < now;
    const base = {
      id: p.id,
      project: p.publicId,
      name: p.name,
      client: p.organization?.companyName ?? "Internal",
      lead: p.manager?.name ?? "",
      status: p.status,
      progress: p.progress,
      dueDate: p.dueDate,
      openTasks: open.length,
      overdueTasks: overdue,
      health: late || overdue >= 3 ? "At risk" : overdue > 0 ? "Watch" : "On track",
    };
    if (!withMoney) return base;
    const sameCur = <T extends { currency: string }>(xs: T[]) => xs.filter((x) => x.currency === p.currency);
    const invoiced = sameCur(p.invoices).reduce((s, i) => s + i.total, 0);
    const collected = sameCur(p.invoices).reduce((s, i) => s + i.payments.reduce((a, x) => a + x.amount, 0), 0);
    const spent = sameCur(p.expenses).reduce((s, e) => s + e.amount, 0);
    return { ...base, currency: p.currency, budget: p.budget, invoiced, collected, spent };
  });
}

/** Open, overdue and recently finished tasks per person. */
export async function workloadReport(user: CurrentUser, now = new Date()) {
  const company = user.permissions.has("reports.company");
  const projectWhere = company ? { archivedAt: null } : { AND: [projectScope(user), { archivedAt: null }] };
  const monthAgo = new Date(now.getTime() - 30 * 864e5);
  const tasks = await db.task.findMany({
    where: { assigneeId: { not: null }, project: projectWhere, OR: [{ status: { not: "DONE" } }, { updatedAt: { gte: monthAgo } }] },
    select: { status: true, dueDate: true, estimateHours: true, assignee: { select: { id: true, name: true, publicId: true } } },
  });
  const people = new Map<string, { name: string; id: string; open: number; inProgress: number; overdue: number; doneLast30: number; estimateOpen: number }>();
  for (const t of tasks) {
    const a = t.assignee!;
    if (!people.has(a.id)) people.set(a.id, { name: a.name, id: a.publicId, open: 0, inProgress: 0, overdue: 0, doneLast30: 0, estimateOpen: 0 });
    const r = people.get(a.id)!;
    if (t.status === "DONE") r.doneLast30 += 1;
    else {
      r.open += 1;
      r.estimateOpen += t.estimateHours ?? 0;
      if (t.status === "IN_PROGRESS" || t.status === "IN_REVIEW") r.inProgress += 1;
      if (t.dueDate && t.dueDate < now) r.overdue += 1;
    }
  }
  return [...people.values()].sort((x, y) => y.open - x.open);
}

/** CSV with a guard against spreadsheet formula injection. */
export function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const cell = (v: unknown) => {
    let s = v instanceof Date ? v.toISOString().slice(0, 10) : v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
}
