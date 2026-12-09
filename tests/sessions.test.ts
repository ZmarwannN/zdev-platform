import { afterAll, describe, expect, it } from "vitest";
import { createSession, revokeAllSessions, revokeSession, SESSION_MAX_AGE_MS, SESSION_TTL_MS, validateSession } from "@/lib/auth/session-store";
import { hashToken } from "@/lib/auth/tokens";
import { cleanupTestUsers, makeUser, testDb } from "./helpers";

afterAll(async () => {
  await cleanupTestUsers();
  await testDb.$disconnect();
});

describe("sessions", () => {
  it("stores only a hash of the token and validates it", async () => {
    const u = await makeUser("DEVELOPER");
    const { token } = await createSession(testDb, u.id);
    const row = await testDb.session.findFirstOrThrow({ where: { userId: u.id } });
    expect(row.tokenHash).toBe(hashToken(token));
    expect(row.tokenHash).not.toContain(token);
    const s = await validateSession(testDb, token);
    expect(s?.user.id).toBe(u.id);
    expect(s?.user.role).toBe("DEVELOPER");
  });

  it("rejects unknown, expired and revoked tokens", async () => {
    const u = await makeUser("OWNER");
    expect(await validateSession(testDb, "not-a-real-token")).toBeNull();
    const { token } = await createSession(testDb, u.id);
    expect(await validateSession(testDb, token, new Date(Date.now() + SESSION_TTL_MS + 1000))).toBeNull();
    const s = await validateSession(testDb, token);
    await revokeSession(testDb, s!.user.sessionId);
    expect(await validateSession(testDb, token)).toBeNull();
  });

  it("rejects sessions of deactivated or invited users", async () => {
    for (const status of ["DEACTIVATED", "INVITED"] as const) {
      const u = await makeUser("PROJECT_MANAGER", status);
      const { token } = await createSession(testDb, u.id);
      expect(await validateSession(testDb, token)).toBeNull();
    }
  });

  it("deactivating a user cuts off an existing session immediately", async () => {
    const u = await makeUser("DEVELOPER");
    const { token } = await createSession(testDb, u.id);
    expect(await validateSession(testDb, token)).not.toBeNull();
    await testDb.user.update({ where: { id: u.id }, data: { status: "DEACTIVATED" } });
    expect(await validateSession(testDb, token)).toBeNull();
  });

  it("slides the expiry when used late in its life, but never past the hard cap", async () => {
    const u = await makeUser("DEVELOPER");
    const { token } = await createSession(testDb, u.id);
    const late = new Date(Date.now() + SESSION_TTL_MS * 0.75);
    const s = await validateSession(testDb, token, late);
    expect(s?.renewed).toBe(true);
    expect(s!.expiresAt.getTime()).toBeGreaterThan(late.getTime() + SESSION_TTL_MS * 0.9);
    expect(await validateSession(testDb, token, new Date(Date.now() + SESSION_MAX_AGE_MS + 1000))).toBeNull();
  });

  it("revokes all other sessions, keeping the current one", async () => {
    const u = await makeUser("OWNER");
    const a = await createSession(testDb, u.id);
    const b = await createSession(testDb, u.id);
    const current = await validateSession(testDb, a.token);
    await revokeAllSessions(testDb, u.id, current!.user.sessionId);
    expect(await validateSession(testDb, a.token)).not.toBeNull();
    expect(await validateSession(testDb, b.token)).toBeNull();
  });

  it("carries per-user permission overrides", async () => {
    const u = await makeUser("PROJECT_MANAGER");
    await testDb.permissionOverride.create({ data: { userId: u.id, permission: "clients.create", granted: true } });
    const { token } = await createSession(testDb, u.id);
    const s = await validateSession(testDb, token);
    expect(s?.user.overrides).toEqual([{ permission: "clients.create", granted: true }]);
  });
});
