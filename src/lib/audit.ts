import type { PrismaClient } from "@/generated/prisma/client";
import { Prisma } from "@/generated/prisma/client";

type Db = Pick<PrismaClient, "auditLog">;

export type AuditEntry = {
  actorId?: string | null;
  action: string; // e.g. "portfolio.update", "auth.login_failed"
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
};

const json = (v: unknown) =>
  v === undefined ? undefined : v === null ? Prisma.JsonNull : (JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue);

/** Append-only audit record. Pass a transaction client to log atomically with the change. */
export async function audit(db: Db, e: AuditEntry) {
  await db.auditLog.create({
    data: {
      actorId: e.actorId ?? null,
      action: e.action,
      entityType: e.entityType,
      entityId: e.entityId ?? null,
      before: json(e.before),
      after: json(e.after),
      ip: e.ip ?? null,
    },
  });
}
