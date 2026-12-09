import { afterAll, describe, expect, it } from "vitest";
import {
  acceptInvitation,
  completePasswordReset,
  findInvitation,
  findPasswordReset,
  INVITE_TTL_MS,
  issueInvitation,
  issuePasswordReset,
  RESET_TTL_MS,
} from "@/lib/accounts/tokens-store";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, validateSession } from "@/lib/auth/session-store";
import { hashToken } from "@/lib/auth/tokens";
import { cleanupTestUsers, makeUser, testDb } from "./helpers";

const PW = "correct horse battery staple 42";

afterAll(async () => {
  await testDb.auditLog.deleteMany({ where: { actor: { publicId: { startsWith: "TEST-" } } } });
  await cleanupTestUsers();
  await testDb.$disconnect();
});

async function invited() {
  const owner = await makeUser("OWNER");
  const u = await makeUser("DEVELOPER", "INVITED");
  const { token } = await testDb.$transaction((tx) => issueInvitation(tx, u, owner.id));
  return { owner, u, token };
}

describe("invitations", () => {
  it("stores only a hash and accepts once, activating the account", async () => {
    const { u, token } = await invited();
    const row = await testDb.invitation.findFirstOrThrow({ where: { userId: u.id } });
    expect(row.tokenHash).toBe(hashToken(token));

    const found = await findInvitation(testDb, token);
    expect(found).toMatchObject({ ok: true, user: { id: u.id, publicId: u.publicId } });

    const r = await acceptInvitation(testDb, token, PW);
    expect(r.ok).toBe(true);
    const after = await testDb.user.findUniqueOrThrow({ where: { id: u.id } });
    expect(after.status).toBe("ACTIVE");
    expect(await verifyPassword(after.passwordHash!, PW)).toBe(true);

    expect(await acceptInvitation(testDb, token, "another long password 99")).toEqual({ ok: false, reason: "used" });
    expect(await verifyPassword((await testDb.user.findUniqueOrThrow({ where: { id: u.id } })).passwordHash!, PW)).toBe(true);
  });

  it("rejects expired, unknown and replaced links", async () => {
    const { owner, u, token } = await invited();
    expect(await findInvitation(testDb, token, new Date(Date.now() + INVITE_TTL_MS + 1000))).toEqual({ ok: false, reason: "expired" });
    expect(await findInvitation(testDb, "nope-nope-nope")).toEqual({ ok: false, reason: "invalid" });

    const second = await testDb.$transaction((tx) => issueInvitation(tx, u, owner.id));
    expect(await findInvitation(testDb, token)).toEqual({ ok: false, reason: "invalid" });
    expect((await findInvitation(testDb, second.token)).ok).toBe(true);
  });

  it("only one of two simultaneous accepts wins", async () => {
    const { token } = await invited();
    const results = await Promise.all([acceptInvitation(testDb, token, PW), acceptInvitation(testDb, token, PW)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it("does not work for a deactivated account", async () => {
    const { u, token } = await invited();
    await testDb.user.update({ where: { id: u.id }, data: { status: "DEACTIVATED" } });
    expect((await findInvitation(testDb, token)).ok).toBe(false);
  });
});

describe("password reset", () => {
  it("resets once, signs out every session, and invalidates older links", async () => {
    const u = await makeUser("CLIENT");
    const s = await createSession(testDb, u.id);
    const first = await issuePasswordReset(testDb, u.id);
    const second = await issuePasswordReset(testDb, u.id);
    expect(await findPasswordReset(testDb, first.token)).toEqual({ ok: false, reason: "invalid" });

    const r = await completePasswordReset(testDb, second.token, PW);
    expect(r.ok).toBe(true);
    expect(await validateSession(testDb, s.token)).toBeNull();
    const after = await testDb.user.findUniqueOrThrow({ where: { id: u.id } });
    expect(await verifyPassword(after.passwordHash!, PW)).toBe(true);
    expect((await completePasswordReset(testDb, second.token, "a different long password 7")).ok).toBe(false);
  });

  it("rejects expired links and inactive accounts", async () => {
    const u = await makeUser("DEVELOPER");
    const { token } = await issuePasswordReset(testDb, u.id);
    expect(await findPasswordReset(testDb, token, new Date(Date.now() + RESET_TTL_MS + 1000))).toEqual({ ok: false, reason: "expired" });
    await testDb.user.update({ where: { id: u.id }, data: { status: "DEACTIVATED" } });
    expect((await findPasswordReset(testDb, token)).ok).toBe(false);
  });
});
