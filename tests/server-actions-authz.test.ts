/**
 * Calls the real server actions the way a forged request would, with a
 * session cookie for each role, and checks the server refuses what the
 * role may not do, with nothing written to the database.
 */
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createSession } from "@/lib/auth/session-store";
import { cleanupTestUsers, makeUser, testDb } from "./helpers";

let cookieValue: string | undefined;
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieValue && name === "zdev_session" ? { name, value: cookieValue } : undefined),
    set: () => {},
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }),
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

const actions = await import("@/app/portal/content/actions");
const { AuthorizationError } = await import("@/lib/auth/dal");

const idle = { status: "idle" } as const;
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const project = fd({ name: "Authz probe project", category: "Test", slug: "authz-probe-project", published: "on" });

async function signInAs(role: "OWNER" | "PROJECT_MANAGER" | "DEVELOPER" | "CLIENT") {
  const u = await makeUser(role);
  cookieValue = (await createSession(testDb, u.id)).token;
  return u;
}

beforeEach(async () => {
  cookieValue = undefined;
  await testDb.portfolioProject.deleteMany({ where: { slug: "authz-probe-project" } });
});
afterAll(async () => {
  await testDb.portfolioProject.deleteMany({ where: { slug: "authz-probe-project" } });
  await testDb.auditLog.deleteMany({ where: { actor: { publicId: { startsWith: "TEST-" } } } });
  await cleanupTestUsers();
  await testDb.$disconnect();
});

describe("server actions enforce permissions", () => {
  it("rejects anonymous calls", async () => {
    await expect(actions.savePortfolio(null, idle, project)).rejects.toBeInstanceOf(AuthorizationError);
    expect(await testDb.portfolioProject.count({ where: { slug: "authz-probe-project" } })).toBe(0);
  });

  for (const role of ["PROJECT_MANAGER", "DEVELOPER", "CLIENT"] as const) {
    it(`rejects content and settings changes from ${role}`, async () => {
      await signInAs(role);
      await expect(actions.savePortfolio(null, idle, project)).rejects.toBeInstanceOf(AuthorizationError);
      await expect(actions.saveContactSettings(idle, fd({ email: "x@example.com" }))).rejects.toBeInstanceOf(AuthorizationError);
      await expect(actions.saveFounder(idle, fd({ name: "Hacker" }))).rejects.toBeInstanceOf(AuthorizationError);
      expect(await testDb.portfolioProject.count({ where: { slug: "authz-probe-project" } })).toBe(0);
    });
  }

  it("lets the owner create content and records it in the audit log", async () => {
    const owner = await signInAs("OWNER");
    await expect(actions.savePortfolio(null, idle, project)).rejects.toMatchObject({ message: "NEXT_REDIRECT" });
    const created = await testDb.portfolioProject.findUniqueOrThrow({ where: { slug: "authz-probe-project" } });
    expect(created.published).toBe(true);
    expect(created.status).toBeNull();
    const log = await testDb.auditLog.findFirst({ where: { actorId: owner.id, action: "portfolio.create" } });
    expect(log?.entityId).toBe(created.id);
  });

  it("returns a validation message instead of saving bad input", async () => {
    await signInAs("OWNER");
    const r = await actions.savePortfolio(null, idle, fd({ name: "X", category: "" }));
    expect(r.status).toBe("error");
  });
});
