import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { CurrentUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { projectScope } from "@/lib/projects/access";
import { getActor } from "@/lib/projects/load";
import { effectiveStatus } from "./invoice";

/**
 * Which invoices a person may read. Owner (finance.manage): all.
 * finance.view_assigned: sent invoices on their projects. Clients: their
 * company's sent invoices. Everyone else: none. Drafts are owner-only.
 */
export async function invoiceScope(user: CurrentUser): Promise<Prisma.InvoiceWhereInput | null> {
  if (user.permissions.has("finance.manage")) return {};
  const sent: Prisma.InvoiceWhereInput = { status: { not: "DRAFT" } };
  if (user.role === "CLIENT") {
    const actor = await getActor(user);
    if (!user.permissions.has("client_portal.access") || !actor.organizationId) return null;
    return { ...sent, organizationId: actor.organizationId };
  }
  if (user.permissions.has("finance.view_assigned")) return { ...sent, project: projectScope(user) };
  return null;
}

export async function loadInvoiceFor(user: CurrentUser, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const scope = await invoiceScope(user);
  if (!scope) return null;
  const inv = await db.invoice.findFirst({
    where: { AND: [{ id }, scope] },
    include: {
      items: true,
      payments: { orderBy: { paidAt: "asc" } },
      organization: true,
      project: { select: { id: true, name: true, publicId: true } },
    },
  });
  if (!inv) return null;
  const paid = inv.payments.reduce((s, p) => s + p.amount, 0);
  return { inv, paid, balance: inv.total - paid, status: effectiveStatus(inv, paid) };
}
