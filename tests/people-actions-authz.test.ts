/**
 * Forged calls to the people server actions: each role may only do what the
 * permission matrix allows, and the owner's own account can't be touched.
 */
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createSession, validateSession } from "@/lib/auth/session-store";
import { cleanupTestUsers, makeUser, testDb } from "./helpers";

let cookieValue: string | undefined;
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieValue && name === "zdev_session" ? { name, value: cookieValue } : undefined),
    set: () => {},
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.10" }),
}));
vi.mock("next/cache", () => ({ updateTag: () => {}, cacheLife: () => {}, cacheTag: () => {}, io: async () => {}, refresh: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/lib/db", () => ({ db: testDb }));
// Test accounts get throwaway IDs so the real ZDEV counters are never consumed.
let seq = 0;
vi.mock("@/lib/ids", () => ({ nextPublicId: async (_tx: unknown, kind: string) => `TEST-${kind}-${Date.now()}-${++seq}` }));

const a = await import("@/app/portal/people/actions");
const { AuthorizationError } = await import("@/lib/auth/dal");

const idle = { status: "idle" } as const;
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const ORG = "Authz Test Co";
const email = () => `invitee-${Date.now()}-${++seq}@example.test`;

async function signInAs(role: "OWNER" | "PROJECT_MANAGER" | "DEVELOPER" | "CLIENT") {
  const u = await makeUser(role);
  cookieValue = (await createSession(testDb, u.id)).token;
  return u;
}

beforeEach(() => {
  cookieValue = undefined;
});
afterAll(async () => {
  await testDb.clientContact.deleteMany({ where: { organization: { companyName: { startsWith: ORG } } } });
  await cleanupTestUsers();
  await testDb.clientOrganization.deleteMany({ where: { companyName: { startsWith: ORG } } });
  await testDb.$disconnect();
});

describe("people actions enforce permissions", () => {
  it("rejects anonymous invites", async () => {
    await expect(a.inviteEmployee(idle, fd({ name: "Anon", email: email(), role: "DEVELOPER" }))).rejects.toBeInstanceOf(AuthorizationError);
    await expect(a.inviteClient(idle, fd({ name: "Anon", email: email(), companyName: ORG }))).rejects.toBeInstanceOf(AuthorizationError);
  });

  for (const role of ["PROJECT_MANAGER", "DEVELOPER", "CLIENT"] as const) {
    it(`${role} can't invite employees, manage accounts or change permissions`, async () => {
      await signInAs(role);
      const victim = await makeUser("DEVELOPER");
      const e = email();
      await expect(a.inviteEmployee(idle, fd({ name: "Sneaky", email: e, role: "PROJECT_MANAGER" }))).rejects.toBeInstanceOf(AuthorizationError);
      await expect(a.setAccountActive(victim.id, false, idle, fd({ confirm: "on" }))).rejects.toBeInstanceOf(AuthorizationError);
      await expect(a.createResetLink(victim.id)).rejects.toBeInstanceOf(AuthorizationError);
      await expect(a.savePermissionOverrides(victim.id, idle, fd({ "perm:finance.view_assigned": "grant" }))).rejects.toBeInstanceOf(AuthorizationError);
      expect(await testDb.user.count({ where: { email: e } })).toBe(0);
      expect((await testDb.user.findUniqueOrThrow({ where: { id: victim.id } })).status).toBe("ACTIVE");
    });
  }

  it("PMs can invite clients only once the owner grants clients.create", async () => {
    const pm = await signInAs("PROJECT_MANAGER");
    const e = email();
    await expect(a.inviteClient(idle, fd({ name: "Client", email: e, companyName: `${ORG} PM` }))).rejects.toBeInstanceOf(AuthorizationError);
    await testDb.permissionOverride.create({ data: { userId: pm.id, permission: "clients.create", granted: true } });
    const r = await a.inviteClient(idle, fd({ name: "Client", email: e, companyName: `${ORG} PM` }));
    expect(r).toMatchObject({ status: "success", link: expect.stringContaining("/invite/") });
    const client = await testDb.user.findUniqueOrThrow({ where: { email: e } });
    // ...but still can't manage that client's account afterwards.
    await expect(a.setAccountActive(client.id, false, idle, fd({ confirm: "on" }))).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("nobody can manage the owner account, including the owner's own through these actions", async () => {
    const owner = await signInAs("OWNER");
    const other = await makeUser("OWNER");
    await expect(a.setAccountActive(other.id, false, idle, fd({ confirm: "on" }))).rejects.toBeInstanceOf(AuthorizationError);
    await expect(a.setAccountActive(owner.id, false, idle, fd({ confirm: "on" }))).rejects.toBeInstanceOf(AuthorizationError);
    await expect(a.savePermissionOverrides(owner.id, idle, fd({}))).rejects.toBeInstanceOf(AuthorizationError);
  });
});

describe("owner workflows", () => {
  it("invites an employee as INVITED with a profile, an ID and a one-time link", async () => {
    const owner = await signInAs("OWNER");
    const e = email();
    const r = await a.inviteEmployee(idle, fd({ name: "New Dev", email: e.toUpperCase(), role: "DEVELOPER", skills: "TypeScript, SQL", hourlyRate: "45.5" }));
    expect(r).toMatchObject({ status: "success", link: expect.stringMatching(/\/invite\/[\w-]{40,}$/) });
    const u = await testDb.user.findUniqueOrThrow({ where: { email: e }, include: { employeeProfile: true, invitations: true } });
    expect(u).toMatchObject({ status: "INVITED", role: "DEVELOPER", passwordHash: null });
    expect(u.employeeProfile).toMatchObject({ skills: ["TypeScript", "SQL"], hourlyRate: 4550 });
    expect(u.invitations).toHaveLength(1);
    expect(u.invitations[0].invitedById).toBe(owner.id);
    expect(await testDb.auditLog.count({ where: { actorId: owner.id, action: "employee.invite", entityId: u.id } })).toBe(1);

    const dup = await a.inviteEmployee(idle, fd({ name: "Again", email: e, role: "DEVELOPER" }));
    expect(dup).toMatchObject({ status: "error" });
  });

  it("deactivating signs the person out and blocks their links; reactivating restores them", async () => {
    await signInAs("OWNER");
    const dev = await makeUser("DEVELOPER");
    await testDb.user.update({ where: { id: dev.id }, data: { passwordHash: "x" } });
    const s = await createSession(testDb, dev.id);
    expect((await a.setAccountActive(dev.id, false, idle, fd({})))).toMatchObject({ status: "error" }); // needs confirm
    expect((await a.setAccountActive(dev.id, false, idle, fd({ confirm: "on" })))).toMatchObject({ status: "success" });
    expect(await validateSession(testDb, s.token)).toBeNull();
    expect((await a.setAccountActive(dev.id, true, idle, fd({})))).toMatchObject({ status: "success" });
    expect((await testDb.user.findUniqueOrThrow({ where: { id: dev.id } })).status).toBe("ACTIVE");
  });

  it("stores only real exceptions, and never grants owner-only permissions", async () => {
    await signInAs("OWNER");
    const pm = await makeUser("PROJECT_MANAGER");
    const r = await a.savePermissionOverrides(
      pm.id,
      idle,
      fd({
        "perm:clients.create": "grant", // off by default: stored
        "perm:messages.internal": "revoke", // on by default: stored
        "perm:projects.view_assigned": "grant", // already on: ignored
        "perm:finance.manage": "grant", // owner-only: ignored
      }),
    );
    expect(r.status).toBe("success");
    const rows = await testDb.permissionOverride.findMany({ where: { userId: pm.id }, orderBy: { permission: "asc" } });
    expect(rows.map((o) => [o.permission, o.granted])).toEqual([
      ["clients.create", true],
      ["messages.internal", false],
    ]);
    expect(await a.savePermissionOverrides(pm.id, idle, fd({ "perm:not.a.thing": "grant" }))).toMatchObject({ status: "error" });
  });

  it("can't add a client to a made-up company", async () => {
    await signInAs("OWNER");
    const r = await a.inviteClient(idle, fd({ name: "C", email: email(), organizationId: "00000000-0000-4000-8000-000000000000" }));
    expect(r).toMatchObject({ status: "error" });
  });
});
