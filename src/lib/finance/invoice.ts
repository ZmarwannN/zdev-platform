import type { InvoiceStatus } from "@/generated/prisma/enums";

// Invoice arithmetic and status, kept pure so it is easy to test.
// Money is integer minor units (cents); quantities may be fractional (hours).

export type Item = { quantity: number; unitPrice: number };

export function lineTotal(i: Item) {
  return Math.round(i.quantity * i.unitPrice);
}

export function computeTotals(items: Item[], taxRateBp: number) {
  const subtotal = items.reduce((s, i) => s + lineTotal(i), 0);
  const tax = Math.round((subtotal * taxRateBp) / 10_000);
  return { subtotal, tax, total: subtotal + tax };
}

/**
 * Status shown to people. Stored status covers DRAFT, SENT, PARTIALLY_PAID,
 * PAID and VOID; "overdue" is derived from the due date so it never goes stale.
 */
export function effectiveStatus(inv: { status: InvoiceStatus; dueDate: Date | null; total: number }, paid: number, now = new Date()): InvoiceStatus {
  if (inv.status === "DRAFT" || inv.status === "VOID") return inv.status;
  if (paid >= inv.total && inv.total > 0) return "PAID";
  if (inv.dueDate && inv.dueDate < startOfDay(now)) return "OVERDUE";
  return paid > 0 ? "PARTIALLY_PAID" : "SENT";
}

/** Stored status after a payment change. */
export function statusAfterPayments(total: number, paid: number): InvoiceStatus {
  if (paid >= total && total > 0) return "PAID";
  return paid > 0 ? "PARTIALLY_PAID" : "SENT";
}

export function startOfDay(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export const INVOICE_STATUS: Record<InvoiceStatus, { label: string; tone: "neutral" | "signal" | "good" | "info" }> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  SENT: { label: "Sent", tone: "info" },
  PARTIALLY_PAID: { label: "Partly paid", tone: "info" },
  PAID: { label: "Paid", tone: "good" },
  OVERDUE: { label: "Overdue", tone: "signal" },
  VOID: { label: "Void", tone: "neutral" },
};

export function formatAmount(minor: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: 2 }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(2)} ${currency}`;
  }
}

/** Ageing buckets for unpaid balances, by days past due. */
export function ageBucket(dueDate: Date | null, now = new Date()) {
  if (!dueDate) return "current";
  const days = Math.floor((startOfDay(now).getTime() - startOfDay(dueDate).getTime()) / 864e5);
  if (days <= 0) return "current";
  if (days <= 30) return "1-30";
  if (days <= 60) return "31-60";
  if (days <= 90) return "61-90";
  return "90+";
}
