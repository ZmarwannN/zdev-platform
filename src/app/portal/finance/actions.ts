"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { authorize } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { appLink, sendEmail } from "@/lib/email";
import { computeTotals, formatAmount, statusAfterPayments } from "@/lib/finance/invoice";
import { fail, type FormState, ok as okState } from "@/lib/form-state";
import { nextPublicId } from "@/lib/ids";
import { clientContactIds, notify } from "@/lib/notify";
import { requestMeta } from "@/lib/request";
import { firstError } from "@/lib/validation/content";
import { expenseSchema, invoiceSchema, paymentSchema, readItems } from "@/lib/validation/finance";

// Money is owner-only: every action here requires finance.manage.

const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);
const toDate = (s?: string) => (s ? new Date(`${s}T00:00:00Z`) : null);
const ip = async () => (await requestMeta()).ip;

function ok(message?: string): FormState {
  refresh();
  return okState(message);
}

async function loadInvoice(id: string) {
  if (!isUuid(id)) return null;
  return db.invoice.findUnique({ where: { id }, include: { payments: true, items: true } });
}

// ── Invoices ──

export async function saveInvoice(invoiceId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("finance.manage");
  const parsed = invoiceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const items = readItems(formData);
  if (!items.success) return fail(firstError(items.error));
  const d = parsed.data;

  const org = await db.clientOrganization.findUnique({ where: { id: d.organizationId } });
  if (!org || org.archivedAt) return fail("That client company doesn't exist.");
  if (d.projectId && (await db.project.count({ where: { id: d.projectId, organizationId: d.organizationId } })) !== 1)
    return fail("That project belongs to a different client.");

  const taxRateBp = Math.round(d.taxRate * 100);
  const { total } = computeTotals(items.data, taxRateBp);
  const data = {
    organizationId: d.organizationId,
    projectId: d.projectId ?? null,
    currency: d.currency,
    issueDate: toDate(d.issueDate),
    dueDate: toDate(d.dueDate),
    taxRateBp,
    notes: d.notes ?? null,
    total,
  };

  if (invoiceId) {
    const before = await loadInvoice(invoiceId);
    if (!before) return fail("That invoice doesn't exist.");
    if (before.status !== "DRAFT") return fail("Sent invoices can't be edited. Void it and create a new one instead.");
    await db.$transaction(async (tx) => {
      await tx.invoiceItem.deleteMany({ where: { invoiceId } });
      await tx.invoice.update({ where: { id: invoiceId }, data: { ...data, items: { create: items.data } } });
      await audit(tx, { actorId: me.id, action: "invoice.update", entityType: "Invoice", entityId: invoiceId, before, after: { ...data, items: items.data }, ip: await ip() });
    });
    return ok("Draft saved.");
  }

  // Drafts get a temporary reference; the ZDEV-INV number is issued when sent, so sent invoices are numbered without gaps.
  const created = await db.$transaction(async (tx) => {
    const id = crypto.randomUUID();
    const inv = await tx.invoice.create({ data: { id, publicId: `DRAFT-${id}`, ...data, items: { create: items.data } } });
    await audit(tx, { actorId: me.id, action: "invoice.create", entityType: "Invoice", entityId: inv.id, after: { ...data, items: items.data }, ip: await ip() });
    return inv;
  });
  redirect(`/portal/finance/invoices/${created.id}?created=1`);
}

export async function deleteDraftInvoice(invoiceId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("finance.manage");
  if (formData.get("confirm") !== "on") return fail("Tick the box to confirm.");
  const inv = await loadInvoice(invoiceId);
  if (!inv || inv.status !== "DRAFT") return fail("Only drafts can be deleted.");
  await db.$transaction(async (tx) => {
    await tx.invoice.delete({ where: { id: invoiceId } });
    await audit(tx, { actorId: me.id, action: "invoice.delete_draft", entityType: "Invoice", entityId: invoiceId, before: inv, ip: await ip() });
  });
  redirect("/portal/finance/invoices");
}

export async function sendInvoice(invoiceId: string): Promise<FormState> {
  const me = await authorize("finance.manage");
  const inv = await loadInvoice(invoiceId);
  if (!inv || inv.status !== "DRAFT") return fail("Only drafts can be sent.");
  if (!inv.items.length || inv.total <= 0) return fail("Add at least one line with an amount before sending.");
  if (!inv.dueDate) return fail("Set a due date before sending.");

  const sent = await db.$transaction(async (tx) => {
    const claimed = await tx.invoice.updateMany({ where: { id: invoiceId, status: "DRAFT" }, data: { status: "SENT" } });
    if (claimed.count !== 1) return null;
    const publicId = await nextPublicId(tx, "invoice");
    const now = new Date();
    const after = await tx.invoice.update({
      where: { id: invoiceId },
      data: { publicId, sentAt: now, issueDate: inv.issueDate ?? toDate(now.toISOString().slice(0, 10)) },
    });
    const contacts = await clientContactIds(tx, inv.organizationId);
    await notify(tx, contacts, {
      type: "invoice.sent",
      title: `New invoice ${publicId}`,
      body: `${formatAmount(inv.total, inv.currency)} due ${inv.dueDate!.toLocaleDateString("en-GB")}`,
      link: `/portal/invoices/${invoiceId}`,
    }, me.id);
    await audit(tx, { actorId: me.id, action: "invoice.send", entityType: "Invoice", entityId: invoiceId, after: { publicId }, ip: await ip() });
    return { after, contacts };
  });
  if (!sent) return fail("This invoice was already sent.");

  const people = await db.user.findMany({ where: { id: { in: sent.contacts }, status: "ACTIVE" }, select: { email: true, name: true } });
  await Promise.all(
    people.map((p) =>
      sendEmail({
        to: p.email,
        subject: `Invoice ${sent.after.publicId} from Z.Dev`,
        text: `Hi ${p.name},\n\nInvoice ${sent.after.publicId} for ${formatAmount(inv.total, inv.currency)} is ready, due ${inv.dueDate!.toLocaleDateString("en-GB")}.\n\nView it in your client portal:\n${appLink(`/portal/invoices/${invoiceId}`)}\n`,
      }),
    ),
  );
  return ok(`Sent as ${sent.after.publicId}. The client can see it in their portal.`);
}

export async function voidInvoice(invoiceId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("finance.manage");
  if (formData.get("confirm") !== "on") return fail("Tick the box to confirm.");
  const inv = await loadInvoice(invoiceId);
  if (!inv || inv.status === "DRAFT" || inv.status === "VOID") return fail("Only sent invoices can be voided.");
  if (inv.payments.length) return fail("This invoice has payments. Remove them first if they were recorded by mistake.");
  await db.invoice.update({ where: { id: invoiceId }, data: { status: "VOID", voidedAt: new Date() } });
  await audit(db, { actorId: me.id, action: "invoice.void", entityType: "Invoice", entityId: invoiceId, ip: await ip() });
  return ok("Invoice voided. Its number stays reserved.");
}

// ── Payments ──

export async function recordPayment(invoiceId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("finance.manage");
  const parsed = paymentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const inv = await loadInvoice(invoiceId);
  if (!inv || inv.status === "DRAFT" || inv.status === "VOID") return fail("Payments can only be recorded on sent invoices.");
  const paid = inv.payments.reduce((s, p) => s + p.amount, 0);
  const balance = inv.total - paid;
  if (parsed.data.amount > balance) return fail(`That's more than the balance of ${formatAmount(balance, inv.currency)}.`);
  await db.$transaction(async (tx) => {
    const p = await tx.payment.create({
      data: { invoiceId, amount: parsed.data.amount, paidAt: new Date(`${parsed.data.paidAt}T00:00:00Z`), method: parsed.data.method ?? null, reference: parsed.data.reference ?? null },
    });
    await tx.invoice.update({ where: { id: invoiceId }, data: { status: statusAfterPayments(inv.total, paid + parsed.data.amount) } });
    await audit(tx, { actorId: me.id, action: "payment.record", entityType: "Payment", entityId: p.id, after: p, ip: await ip() });
  });
  return ok(paid + parsed.data.amount >= inv.total ? "Payment recorded. The invoice is paid in full." : "Payment recorded.");
}

export async function deletePayment(paymentId: string) {
  const me = await authorize("finance.manage");
  if (!isUuid(paymentId)) return;
  await db.$transaction(async (tx) => {
    const p = await tx.payment.delete({ where: { id: paymentId } });
    const inv = await tx.invoice.findUniqueOrThrow({ where: { id: p.invoiceId }, include: { payments: true } });
    const paid = inv.payments.reduce((s, x) => s + x.amount, 0);
    if (inv.status !== "VOID") await tx.invoice.update({ where: { id: inv.id }, data: { status: statusAfterPayments(inv.total, paid) } });
    await audit(tx, { actorId: me.id, action: "payment.delete", entityType: "Payment", entityId: paymentId, before: p, ip: await ip() });
  });
  refresh();
}

// ── Expenses ──

export async function saveExpense(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("finance.manage");
  const parsed = expenseSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const d = parsed.data;
  if (d.projectId && (await db.project.count({ where: { id: d.projectId } })) !== 1) return fail("That project doesn't exist.");
  const e = await db.expense.create({
    data: { category: d.category, description: d.description ?? null, amount: d.amount, currency: d.currency, spentAt: new Date(`${d.spentAt}T00:00:00Z`), projectId: d.projectId ?? null },
  });
  await audit(db, { actorId: me.id, action: "expense.create", entityType: "Expense", entityId: e.id, after: e, ip: await ip() });
  return ok("Expense added.");
}

export async function deleteExpense(expenseId: string) {
  const me = await authorize("finance.manage");
  if (!isUuid(expenseId)) return;
  const before = await db.expense.delete({ where: { id: expenseId } });
  await audit(db, { actorId: me.id, action: "expense.delete", entityType: "Expense", entityId: expenseId, before, ip: await ip() });
  refresh();
}
