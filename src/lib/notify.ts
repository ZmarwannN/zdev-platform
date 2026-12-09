import type { PrismaClient } from "@/generated/prisma/client";

// In-app notifications. Call inside the same transaction as the change when
// possible. The person who caused the event is never notified about it.

type Db = Pick<PrismaClient, "notification" | "clientContact" | "project" | "user">;

export type Note = { type: string; title: string; body?: string; link?: string };

export async function notify(db: Db, userIds: (string | null | undefined)[], note: Note, actorId?: string) {
  const ids = [...new Set(userIds.filter((u): u is string => !!u && u !== actorId))];
  if (!ids.length) return;
  // Deactivated accounts don't collect notifications.
  const active = await db.user.findMany({ where: { id: { in: ids }, status: { not: "DEACTIVATED" }, isAi: false }, select: { id: true } });
  if (!active.length) return;
  await db.notification.createMany({
    data: active.map((u) => ({ userId: u.id, type: note.type, title: note.title.slice(0, 200), body: note.body?.slice(0, 500) ?? null, link: note.link ?? null })),
  });
}

/** Client contacts of a company. */
export async function clientContactIds(db: Db, organizationId: string | null) {
  if (!organizationId) return [];
  const rows = await db.clientContact.findMany({ where: { organizationId }, select: { userId: true } });
  return rows.map((r) => r.userId);
}

/** The project's lead, or the owners when it has none. */
export async function projectLeadIds(db: Db, projectId: string) {
  const p = await db.project.findUnique({ where: { id: projectId }, select: { managerId: true } });
  if (p?.managerId) return [p.managerId];
  const owners = await db.user.findMany({ where: { role: "OWNER", status: "ACTIVE" }, select: { id: true } });
  return owners.map((o) => o.id);
}
