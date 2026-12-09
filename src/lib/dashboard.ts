import "server-only";
import type { ProjectStatus } from "@/generated/prisma/enums";
import { db } from "@/lib/db";

const ACTIVE: ProjectStatus[] = ["PLANNING", "IN_DEVELOPMENT", "TESTING", "CLIENT_REVIEW", "REVISION"];
const PENDING: ProjectStatus[] = ["INQUIRY", "PROPOSAL_SENT", "AWAITING_APPROVAL", "ON_HOLD"];

/** Company-wide KPIs for the owner dashboard. All live database queries. */
export async function getCompanyStats(now = new Date()) {
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const inTwoWeeks = new Date(now.getTime() + 14 * 864e5);
  const notArchived = { archivedAt: null };

  const [active, completed, pending, clients, employees, tasksInProgress, overdueTasks, upcoming, monthPayments, openInvoices, newInquiries] =
    await Promise.all([
      db.project.count({ where: { ...notArchived, status: { in: ACTIVE } } }),
      db.project.count({ where: { ...notArchived, status: "COMPLETED" } }),
      db.project.count({ where: { ...notArchived, status: { in: PENDING } } }),
      db.clientOrganization.count({ where: notArchived }),
      db.user.count({ where: { role: { in: ["PROJECT_MANAGER", "DEVELOPER"] }, status: { not: "DEACTIVATED" } } }),
      db.task.count({ where: { status: { in: ["IN_PROGRESS", "IN_REVIEW"] } } }),
      db.task.count({ where: { status: { not: "DONE" }, dueDate: { lt: now } } }),
      db.milestone.findMany({
        where: { status: { notIn: ["APPROVED", "DONE"] }, dueDate: { gte: now, lte: inTwoWeeks } },
        orderBy: { dueDate: "asc" },
        take: 5,
        include: { project: { select: { name: true, publicId: true } } },
      }),
      db.payment.aggregate({ _sum: { amount: true }, where: { paidAt: { gte: monthStart } } }),
      db.invoice.findMany({
        where: { status: { in: ["SENT", "PARTIALLY_PAID", "OVERDUE"] } },
        select: { total: true, payments: { select: { amount: true } } },
      }),
      db.inquiry.count({ where: { status: "NEW" } }),
    ]);

  const outstanding = openInvoices.reduce((sum, i) => sum + i.total - i.payments.reduce((s, p) => s + p.amount, 0), 0);
  return {
    active,
    completed,
    pending,
    clients,
    employees,
    tasksInProgress,
    overdueTasks,
    upcoming,
    monthlyRevenue: monthPayments._sum.amount ?? 0,
    outstanding,
    newInquiries,
  };
}

/** Setup items the owner still has to complete, derived from real data. */
export async function getSetupChecklist() {
  const [founder, unconfirmed, contact, owner] = await Promise.all([
    db.founderProfile.findUnique({ where: { id: "founder" } }),
    db.portfolioProject.count({ where: { published: true, status: null } }),
    db.siteSetting.findUnique({ where: { key: "contact" } }),
    db.user.count({ where: { role: { not: "OWNER" } } }),
  ]);
  const contactValue = (contact?.value ?? {}) as { email?: string };
  return [
    { done: !!founder?.photoUrl, label: "Add your founder photo", href: "/portal/content/founder" },
    { done: (founder?.skills.length ?? 0) > 0, label: "List your skills and technologies", href: "/portal/content/founder" },
    { done: unconfirmed === 0, label: "Confirm status, role and tech for published projects", href: "/portal/content/portfolio" },
    { done: !!contactValue.email, label: "Set the business email shown on the site", href: "/portal/settings" },
    { done: owner > 0, label: "Invite your first team member or client (Phase 3)", href: "/portal" },
  ];
}

export function formatMoney(minor: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(minor / 100);
}
