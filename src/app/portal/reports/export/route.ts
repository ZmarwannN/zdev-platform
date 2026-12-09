import { getCurrentUser } from "@/lib/auth/dal";
import { agingReport, allowedReports, projectsReport, type ReportKind, revenueReport, toCsv, workloadReport } from "@/lib/reports";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in required", { status: 401 });
  const kind = new URL(req.url).searchParams.get("kind") as ReportKind | null;
  if (!kind || !allowedReports(user).includes(kind)) return new Response("Not found", { status: 404 });

  const money = (n: number | null | undefined) => (n == null ? "" : (n / 100).toFixed(2));
  let rows: Record<string, unknown>[] = [];
  if (kind === "revenue") rows = (await revenueReport()).rows.map((r) => ({ month: r.month, currency: r.currency, invoiced: money(r.invoiced), collected: money(r.collected) }));
  if (kind === "aging") rows = (await agingReport()).map((r) => ({ invoice: r.invoice, client: r.client, currency: r.currency, due_date: r.dueDate, days_late: r.bucket, balance: money(r.balance) }));
  if (kind === "projects")
    rows = (await projectsReport(user)).map((r) => {
      const out: Record<string, unknown> = { ...r };
      delete out.id;
      for (const k of ["budget", "invoiced", "collected", "spent"]) if (k in out) out[k] = money(out[k] as number | null);
      return out;
    });
  if (kind === "workload") rows = await workloadReport(user);

  const date = new Date().toISOString().slice(0, 10);
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="zdev-${kind}-${date}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
