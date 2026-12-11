/**
 * Members the owner creates with a temporary password can do nothing in the
 * portal until they replace it with their own.
 */
import { afterAll, describe, expect, it, vi } from "vitest";
import { generateTempPassword } from "@/lib/accounts/temp-password";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, validateSession } from "@/lib/auth/session-store";
import { cleanupTestUsers, makeUser, testDb } from "./helpers";

let cookieValue: string | undefined;
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieValue && name === "zdev_session" ? { name, value: cookieValue } : undefined),
    set: () => {},
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.11" }),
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

const dal = await import("@/lib/auth/dal");
const { chooseOwnPassword } = await import("@/lib/auth/account-actions");

const idle = { status: "idle" } as const;
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const redirectOf = (p: Promise<unknown>) => p.then(() => null, (e: { url?: string }) => e.url ?? Promise.reject(e));

afterAll(async () => {
  await cleanupTestUsers();
  await testDb.$disconnect();
});

describe("generateTempPassword", () => {
  it("makes long, unambiguous, different passwords", () => {
    const seen = new Set(Array.from({ length: 200 }, generateTempPassword));
    expect(seen.size).toBe(200);
    for (const p of seen) {
      expect(p).toMatch(/^[a-zA-Z2-9]{4}(-[a-zA-Z2-9]{4}){3}$/);
      expect(p).not.toMatch(/[0O1lI]/);
    }
  });
});

describe("first sign-in with a temporary password", () => {
  async function tempUser() {
    const u = await makeUser("DEVELOPER");
    await testDb.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword("Temp-Pass-Abcd-2345"), mustChangePassword: true } });
    const s = await createSession(testDb, u.id);
    cookieValue = s.token;
    return { u, s };
  }

  it("blocks the portal and every action until they choose their own", async () => {
    await tempUser();
    expect(await dal.getCurrentUser()).toBeNull();
    expect(await redirectOf(dal.requireUser())).toBe("/choose-password");
    await expect(dal.authorize()).rejects.toThrow("Choose your own password first.");
  });

  it("refuses the same password, then replaces it, keeps this session and ends the others", async () => {
    const { u, s } = await tempUser();
    const other = await createSession(testDb, u.id);
    expect(await chooseOwnPassword(idle, fd({ password: "Temp-Pass-Abcd-2345", confirm: "Temp-Pass-Abcd-2345" }))).toMatchObject({ status: "error" });
    expect(await chooseOwnPassword(idle, fd({ password: "short", confirm: "short" }))).toMatchObject({ status: "error" });

    expect(await redirectOf(chooseOwnPassword(idle, fd({ password: "my own long passphrase", confirm: "my own long passphrase" })))).toBe("/portal?welcome=1");
    const after = await testDb.user.findUniqueOrThrow({ where: { id: u.id } });
    expect(after.mustChangePassword).toBe(false);
    expect(await verifyPassword(after.passwordHash!, "my own long passphrase")).toBe(true);
    expect(await validateSession(testDb, s.token)).not.toBeNull();
    expect(await validateSession(testDb, other.token)).toBeNull();
    expect((await dal.getCurrentUser())?.id).toBe(u.id);
  });

  it("sends someone without a temporary password straight to the portal", async () => {
    const u = await makeUser("DEVELOPER");
    cookieValue = (await createSession(testDb, u.id)).token;
    expect(await redirectOf(chooseOwnPassword(idle, fd({ password: "x", confirm: "x" })))).toBe("/portal");
  });
});
