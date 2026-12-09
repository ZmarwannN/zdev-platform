/**
 * Project control actions: quick status changes, restore and permanent delete.
 * Forged calls from each kind of account must be refused on the server.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createSession } from "@/lib/auth/session-store";
import { cleanupTestUsers, makeUser, testDb } from "./helpers";

let cookieValue: string | undefined;
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieValue && name === "zdev_session" ? { name, value: cookieValue } : undefined),
    set: () => {},
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.12" }),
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
let seq = 0;
vi.mock("@/lib/ids", () => ({ nextPublicId: async (_tx: unknown, kind: string) => `TEST-${kind}-${Date.now()}-${++seq}` }));

const a = await import("@/app/portal/projects/actions");
const { AuthorizationError } = await import("@/lib/auth/dal");

const idle = { status: "idle" } as const;
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const denied = (p: Promise<unknown>) => expect(p).rejects.toBeInstanceOf(AuthorizationError);

type U = Awaited<ReturnType<typeof makeUser>>;
let owner: U, pm: U, dev: U, client: U;
let orgId: string;

async function as(u: U) {
  cookieValue = (await createSession(testDb, u.id)).token;
}
async function makeProject(extra: object = {}) {
  return testDb.project.create({
    data: {
      publicId: `TEST-PRJ-${Date.now()}-${++seq}`,
      name: "Control project",
      organizationId: orgId,
      managerId: pm.id,
      members: { create: { userId: dev.id } },
      ...extra,
    },
  });
}

beforeAll(async () => {
  [owner, pm, dev, client] = await Promise.all([makeUser("OWNER"), makeUser("PROJECT_MANAGER"), makeUser("DEVELOPER"), makeUser("CLIENT")]);
  orgId = (await testDb.clientOrganization.create({ data: { companyName: "Control Co" } })).id;
  await testDb.clientContact.create({ data: { userId: client.id, organizationId: orgId } });
});
beforeEach(() => {
  cookieValue = undefined;
});
afterAll(async () => {
  await testDb.invoice.deleteMany({ where: { organizationId: orgId } });
  await testDb.project.deleteMany({ where: { publicId: { startsWith: "TEST-" } } });
  await testDb.clientContact.deleteMany({ where: { organizationId: orgId } });
  await cleanupTestUsers();
  await testDb.clientOrganization.deleteMany({ where: { id: orgId } });
  await testDb.$disconnect();
});

describe("setProjectStatus", () => {
  it("lets the lead and the owner change status; refuses developer and client", async () => {
    const p = await makeProject();
    await as(dev);
    await denied(a.setProjectStatus(p.id, fd({ status: "TESTING" })));
    await as(client);
    await denied(a.setProjectStatus(p.id, fd({ status: "COMPLETED" })));
    await as(pm);
    await a.setProjectStatus(p.id, fd({ status: "TESTING" }));
    expect((await testDb.project.findUniqueOrThrow({ where: { id: p.id } })).status).toBe("TESTING");
    await as(owner);
    await a.setProjectStatus(p.id, fd({ status: "NOT_A_STATUS" }));
    expect((await testDb.project.findUniqueOrThrow({ where: { id: p.id } })).status).toBe("TESTING");
  });
});

describe("quickTaskStatus", () => {
  it("lets the assignee move their own task, but not someone else's", async () => {
    const p = await makeProject();
    const mine = await testDb.task.create({ data: { projectId: p.id, title: "Mine", assigneeId: dev.id } });
    const theirs = await testDb.task.create({ data: { projectId: p.id, title: "Theirs", assigneeId: pm.id } });
    await as(dev);
    await a.quickTaskStatus(mine.id, fd({ status: "IN_PROGRESS" }));
    expect((await testDb.task.findUniqueOrThrow({ where: { id: mine.id } })).status).toBe("IN_PROGRESS");
    await denied(a.quickTaskStatus(theirs.id, fd({ status: "DONE" })));
  });
});

describe("restoreProject and deleteProject", () => {
  it("only the owner can restore or delete", async () => {
    const p = await makeProject({ archivedAt: new Date() });
    for (const u of [pm, dev, client]) {
      await as(u);
      await denied(a.restoreProject(p.id));
      await denied(a.deleteProject(p.id, idle, fd({ confirmId: p.publicId })));
    }
    await as(owner);
    await a.restoreProject(p.id);
    expect((await testDb.project.findUniqueOrThrow({ where: { id: p.id } })).archivedAt).toBeNull();
  });

  it("needs the project ID typed exactly, then deletes the project and its work", async () => {
    const p = await makeProject();
    await testDb.task.create({ data: { projectId: p.id, title: "Doomed task" } });
    const file = await testDb.file.create({
      data: { storageKey: "db:x", name: "a.txt", mimeType: "text/plain", size: 1, uploadedById: owner.id, projectId: p.id, visibility: "INTERNAL" },
    });
    await testDb.fileBlob.create({ data: { fileId: file.id, data: new Uint8Array([1]) } });
    await as(owner);
    expect(await a.deleteProject(p.id, idle, fd({ confirmId: "wrong" }))).toMatchObject({ status: "error" });
    await expect(a.deleteProject(p.id, idle, fd({ confirmId: p.publicId.toLowerCase() }))).rejects.toMatchObject({ url: "/portal/projects?deleted=1" });
    expect(await testDb.project.findUnique({ where: { id: p.id } })).toBeNull();
    expect(await testDb.task.count({ where: { projectId: p.id } })).toBe(0);
    expect(await testDb.file.findUnique({ where: { id: file.id } })).toBeNull();
    expect(await testDb.fileBlob.findUnique({ where: { fileId: file.id } })).toBeNull();
  });

  it("refuses to delete a project with issued invoices", async () => {
    const p = await makeProject();
    await testDb.invoice.create({
      data: { publicId: `TEST-INV-${Date.now()}`, organizationId: orgId, projectId: p.id, status: "SENT", issueDate: new Date(), dueDate: new Date(), currency: "USD" },
    });
    await as(owner);
    expect(await a.deleteProject(p.id, idle, fd({ confirmId: p.publicId }))).toMatchObject({ status: "error" });
    expect(await testDb.project.findUnique({ where: { id: p.id } })).not.toBeNull();
  });
});
