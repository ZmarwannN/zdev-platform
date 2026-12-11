import type { PrismaClient } from "@/generated/prisma/client";
import type { Role } from "@/generated/prisma/enums";
import { generateToken, hashToken } from "./tokens";

// Database side of sessions, kept free of Next.js APIs so it can be tested directly.

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days idle expiry
export const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // hard cap: sign in again after 30 days
const RENEW_WHEN_LEFT_MS = SESSION_TTL_MS / 2;

type Db = Pick<PrismaClient, "session" | "user">;

export type SessionUser = {
  id: string;
  publicId: string;
  name: string;
  email: string;
  role: Role;
  /** Signed in with a temporary password the owner set: must choose their own before anything else. */
  mustChangePassword: boolean;
  sessionId: string;
  overrides: { permission: string; granted: boolean }[];
};

export async function createSession(db: Db, userId: string, meta: { ip?: string; userAgent?: string } = {}) {
  const token = generateToken();
  const now = Date.now();
  const expiresAt = new Date(now + SESSION_TTL_MS);
  await db.session.create({
    data: { userId, tokenHash: hashToken(token), expiresAt, ip: meta.ip, userAgent: meta.userAgent?.slice(0, 300) },
  });
  // The cookie lives until the hard cap; the database decides if the session is still valid.
  return { token, expiresAt, cookieExpiresAt: new Date(now + SESSION_MAX_AGE_MS) };
}

/**
 * Returns the user for a valid session, or null. A session is valid when it
 * exists, is not revoked or expired, and its user is ACTIVE. Sessions slide:
 * one used in the second half of its life is extended.
 */
export async function validateSession(
  db: Db,
  token: string,
  now = new Date(),
): Promise<{ user: SessionUser; expiresAt: Date; renewed: boolean } | null> {
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        select: {
          id: true,
          publicId: true,
          name: true,
          email: true,
          role: true,
          status: true,
          mustChangePassword: true,
          permissionOverrides: { select: { permission: true, granted: true } },
        },
      },
    },
  });
  if (!session || session.revokedAt || session.expiresAt <= now) return null;
  if (session.user.status !== "ACTIVE") return null;

  let expiresAt = session.expiresAt;
  let renewed = false;
  const hardCap = session.createdAt.getTime() + SESSION_MAX_AGE_MS;
  if (now.getTime() >= hardCap) return null;
  if (expiresAt.getTime() - now.getTime() < RENEW_WHEN_LEFT_MS && expiresAt.getTime() < hardCap) {
    expiresAt = new Date(Math.min(now.getTime() + SESSION_TTL_MS, hardCap));
    await db.session.update({ where: { id: session.id }, data: { expiresAt } });
    renewed = true;
  }
  const { permissionOverrides, id, publicId, name, email, role, mustChangePassword } = session.user;
  const u = { id, publicId, name, email, role, mustChangePassword };
  return { user: { ...u, sessionId: session.id, overrides: permissionOverrides }, expiresAt, renewed };
}

export async function revokeSession(db: Db, sessionId: string) {
  await db.session.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function revokeAllSessions(db: Db, userId: string, exceptSessionId?: string) {
  await db.session.updateMany({
    where: { userId, revokedAt: null, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
    data: { revokedAt: new Date() },
  });
}
