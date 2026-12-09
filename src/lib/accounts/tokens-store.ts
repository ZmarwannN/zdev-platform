import type { PrismaClient } from "@/generated/prisma/client";
import type { Role } from "@/generated/prisma/enums";
import { audit } from "@/lib/audit";
import { hashPassword } from "@/lib/auth/password";
import { revokeAllSessions } from "@/lib/auth/session-store";
import { generateToken, hashToken } from "@/lib/auth/tokens";

// Invitation and password-reset tokens. Only sha256 hashes are stored, links are
// single use, and they expire. Kept free of Next.js APIs so tests can call them.

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

type Db = PrismaClient;
type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

/** Issues a fresh invite link for an INVITED account, revoking any earlier open link. */
export async function issueInvitation(tx: Tx, user: { id: string; email: string; role: Role }, invitedById: string, now = new Date()) {
  await tx.invitation.updateMany({
    where: { userId: user.id, acceptedAt: null, revokedAt: null },
    data: { revokedAt: now },
  });
  const token = generateToken();
  const expiresAt = new Date(now.getTime() + INVITE_TTL_MS);
  await tx.invitation.create({
    data: { userId: user.id, email: user.email, role: user.role, tokenHash: hashToken(token), expiresAt, invitedById },
  });
  return { token, expiresAt };
}

export type InvitationLookup =
  | { ok: true; invitation: { id: string; userId: string; expiresAt: Date }; user: { id: string; name: string; email: string; publicId: string; role: Role } }
  | { ok: false; reason: "invalid" | "expired" | "used" };

/** Checks an invite link without consuming it. */
export async function findInvitation(db: Pick<Db, "invitation">, token: string, now = new Date()): Promise<InvitationLookup> {
  if (!token || token.length > 100) return { ok: false, reason: "invalid" };
  const inv = await db.invitation.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, name: true, email: true, publicId: true, role: true, status: true } } },
  });
  if (!inv || inv.revokedAt) return { ok: false, reason: "invalid" };
  if (inv.acceptedAt || inv.user.status !== "INVITED") return { ok: false, reason: "used" };
  if (inv.expiresAt <= now) return { ok: false, reason: "expired" };
  const { id, name, email, publicId, role } = inv.user;
  const user = { id, name, email, publicId, role };
  return { ok: true, invitation: { id: inv.id, userId: inv.userId, expiresAt: inv.expiresAt }, user };
}

/**
 * Accepts an invite: sets the first password and activates the account.
 * The conditional update makes it single use even under concurrent submits.
 */
export async function acceptInvitation(db: Db, token: string, password: string, ip?: string, now = new Date()) {
  const found = await findInvitation(db, token, now);
  if (!found.ok) return found;
  const passwordHash = await hashPassword(password);
  const done = await db.$transaction(async (tx) => {
    const claimed = await tx.invitation.updateMany({
      where: { id: found.invitation.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: now } },
      data: { acceptedAt: now },
    });
    if (claimed.count !== 1) return false;
    const activated = await tx.user.updateMany({
      where: { id: found.user.id, status: "INVITED" },
      data: { status: "ACTIVE", passwordHash },
    });
    if (activated.count !== 1) throw new Error("Invited account is no longer pending.");
    await audit(tx, { actorId: found.user.id, action: "auth.invite_accepted", entityType: "User", entityId: found.user.id, ip });
    return true;
  });
  return done ? ({ ok: true, user: found.user } as const) : ({ ok: false, reason: "used" } as const);
}

/** Creates a one-hour reset link for an ACTIVE account. Earlier unused links stop working. */
export async function issuePasswordReset(db: Db, userId: string, now = new Date()) {
  const token = generateToken();
  const expiresAt = new Date(now.getTime() + RESET_TTL_MS);
  await db.$transaction([
    db.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } }),
    db.passwordResetToken.create({ data: { userId, tokenHash: hashToken(token), expiresAt } }),
  ]);
  return { token, expiresAt };
}

export type ResetLookup =
  | { ok: true; tokenId: string; user: { id: string; email: string; name: string } }
  | { ok: false; reason: "invalid" | "expired" };

export async function findPasswordReset(db: Pick<Db, "passwordResetToken">, token: string, now = new Date()): Promise<ResetLookup> {
  if (!token || token.length > 100) return { ok: false, reason: "invalid" };
  const t = await db.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, email: true, name: true, status: true } } },
  });
  if (!t || t.usedAt || t.user.status !== "ACTIVE") return { ok: false, reason: "invalid" };
  if (t.expiresAt <= now) return { ok: false, reason: "expired" };
  return { ok: true, tokenId: t.id, user: { id: t.user.id, email: t.user.email, name: t.user.name } };
}

/** Sets a new password from a reset link, then signs the account out everywhere. */
export async function completePasswordReset(db: Db, token: string, password: string, ip?: string, now = new Date()) {
  const found = await findPasswordReset(db, token, now);
  if (!found.ok) return found;
  const passwordHash = await hashPassword(password);
  const done = await db.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: found.tokenId, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (claimed.count !== 1) return false;
    await tx.passwordResetToken.updateMany({ where: { userId: found.user.id, usedAt: null }, data: { usedAt: now } });
    await tx.user.update({ where: { id: found.user.id }, data: { passwordHash } });
    await revokeAllSessions(tx, found.user.id);
    await audit(tx, { actorId: found.user.id, action: "auth.password_reset", entityType: "User", entityId: found.user.id, ip });
    return true;
  });
  return done ? ({ ok: true, user: found.user } as const) : ({ ok: false, reason: "invalid" } as const);
}
