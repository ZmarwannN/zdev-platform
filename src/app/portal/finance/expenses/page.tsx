import { SelectField, TextField } from "@/components/portal/fields";
import { ActionForm } from "@/components/portal/form";
import { EmptyState, PageBody, Panel } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { formatAmount } from "@/lib/finance/invoice";
import { fmtDate } from "@/lib/projects/labels";
import { EXPENSE_CATEGORIES } from "@/lib/validation/finance";
import { deleteExpense, saveExpense } from "../actions";
import { FinanceHeader } from "../tabs";

export const metadata = { title: "Expenses" };

export default async function ExpensesPage() {
  await requirePagePermission("finance.manage");
  const [expenses, projects] = await Promise.all([
    db.expense.findMany({ orderBy: { spentAt: "desc" }, take: 300, include: { project: { select: { name: true, publicId: true } } } }),
    db.project.findMany({ where: { archivedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <PageBody>
      <FinanceHeader current="/portal/finance/expenses" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.6fr]">
        <Panel title="Add expense">
          <ActionForm action={saveExpense} submitLabel="Add expense">
            <SelectField name="category" label="Category" required defaultValue="" options={[{ value: "", label: "Choose…" }, ...EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))]} />
            <TextField name="description" label="Description" />
            <div className="grid grid-cols-2 gap-4">
              <TextField name="amount" label="Amount" type="number" required />
              <TextField name="currency" label="Currency" required defaultValue="USD" />
            </div>
            <TextField name="spentAt" label="Date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
            <SelectField name="projectId" label="Project" defaultValue="" options={[{ value: "", label: "Company overhead" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]} hint="Project expenses count against its budget in reports." />
          </ActionForm>
        </Panel>
        <div>
          {expenses.length ? (
            <ul className="divide-y divide-line rounded-card border border-line bg-surface">
              {expenses.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
                  <span className="w-24 text-graphite">{fmtDate(e.spentAt)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold">{e.category}</span>
                    <span className="block text-xs text-graphite">{[e.description, e.project?.name].filter(Boolean).join(" · ") || "Overhead"}</span>
                  </span>
                  <span className="font-mono">{formatAmount(e.amount, e.currency)}</span>
                  <form action={deleteExpense.bind(null, e.id)}>
                    <button type="submit" className="min-h-10 text-xs font-semibold text-signal-ink underline underline-offset-4" aria-label={`Delete ${e.category} expense`}>Delete</button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No expenses yet" body="Record software, contractors and other costs to see real project margins." />
          )}
        </div>
      </div>
    </PageBody>
  );
}
