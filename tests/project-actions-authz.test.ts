/**
 * Forged calls to the project server actions with a session for each kind of
 * account: the server must refuse anything outside that person's projects.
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
const ORG = "ProjAuthz Co";
const denied = (p: Promise<unknown>) => expect(p).rejects.toBeInstanceOf(AuthorizationError);

type U = Awaited<ReturnType<typeof makeUser>>;
let owner: U, pm: U, dev: U, outsider: U, clientA: U, clientB: U;
let orgA: string, orgB: string, projectId: string, otherProjectId: string, devTaskId: string, otherTaskId: string;

async function as(u: U) {
  cookieValue = (await createSession(testDb, u.id)).token;
}

beforeAll(async () => {
  [owner, pm, dev, outsider, clientA, clientB] = await Promise.all([
    makeUser("OWNER"),
    makeUser("PROJECT_MANAGER"),
    makeUser("DEVELOPER"),
    makeUser("DEVELOPER"),
    makeUser("CLIENT"),
    makeUser("CLIENT"),
  ]);
  orgA = (await testDb.clientOrganization.create({ data: { companyName: `${ORG} A` } })).id;
  orgB = (await testDb.clientOrganization.create({ data: { companyName: `${ORG} B` } })).id;
  await testDb.clientContact.create({ data: { userId: clientA.id, organizationId: orgA } });
  await testDb.clientContact.create({ data: { userId: clientB.id, organizationId: orgB } });
  const p = await testDb.project.create({
    data: { publicId: `TEST-PRJ-${Date.now()}-a`, name: "Authz project", organizationId: orgA, managerId: pm.id, members: { create: { userId: dev.id } } },
  });
  projectId = p.id;
  otherProjectId = (await testDb.project.create({ data: { publicId: `TEST-PRJ-${Date.now()}-b`, name: "Other project", organizationId: orgB } })).id;
  devTaskId = (await testDb.task.create({ data: { projectId, title: "Dev's task", assigneeId: dev.id } })).id;
  otherTaskId = (await testDb.task.create({ data: { projectId, title: "Someone else's task", assigneeId: pm.id } })).id;
});
beforeEach(() => {
  cookieValue = undefined;
});
afterAll(async () => {
  await testDb.project.deleteMany({ where: { publicId: { startsWith: "TEST-" } } });
  await testDb.clientContact.deleteMany({ where: { organization: { companyName: { startsWith: ORG } } } });
  await cleanupTestUsers();
  await testDb.clientOrganization.deleteMany({ where: { companyName: { startsWith: ORG } } });
  await testDb.$disconnect();
});

describe("people outside the project", () => {
  it("anonymous calls are refused", async () => {
    await denied(a.saveTask(projectId, null, idle, fd({ title: "x task" })));
    await denied(a.createChangeRequest(projectId, idle, fd({ title: "x", description: "x".repeat(20) })));
  });

  it("a developer who isn't on the project can't read or change it", async () => {
    await as(outsider);
    await denied(a.saveTask(projectId, null, idle, fd({ title: "Sneaky task" })));
    await denied(a.addTaskComment(devTaskId, idle, fd({ body: "hello" })));
    await denied(a.setTaskStatus(devTaskId, idle, fd({ status: "DONE" })));
    expect(await testDb.task.count({ where: { title: "Sneaky task" } })).toBe(0);
  });

  it("a client from another company can't touch the project", async () => {
    await as(clientB);
    await denied(a.createChangeRequest(projectId, idle, fd({ title: "Other company", description: "Should never be stored." })));
    expect(await testDb.changeRequest.count({ where: { projectId } })).toBe(0);
  });

  it("a PM can't create projects without the projects.create grant", async () => {
    await as(pm);
    await denied(a.createProject(idle, fd({ name: "PM project", status: "PLANNING", priority: "MEDIUM" })));
  });
});

describe("developers on the project", () => {
  it("can move their own task but not someone else's, and can't plan work", async () => {
    await as(dev);
    expect(await a.setTaskStatus(devTaskId, idle, fd({ status: "IN_PROGRESS" }))).toMatchObject({ status: "success" });
    await denied(a.setTaskStatus(otherTaskId, idle, fd({ status: "DONE" })));
    await denied(a.saveTask(projectId, null, idle, fd({ title: "Dev-made task" })));
    await denied(a.addMember(projectId, idle, fd({ userId: outsider.id })));
    await denied(a.postUpdate(projectId, idle, fd({ period: "Week 1", summary: "Not allowed to post this." })));
    expect(await a.addTaskComment(devTaskId, idle, fd({ body: "Started on this." }))).toMatchObject({ status: "success" });
  });
});

describe("the project lead", () => {
  it("can't assign work to people outside the team or link another project's milestone", async () => {
    await as(pm);
    const otherMilestone = await testDb.milestone.create({ data: { projectId: otherProjectId, title: "Not yours" } });
    expect(await a.saveTask(projectId, null, idle, fd({ title: "Bad assignee", assigneeId: outsider.id }))).toMatchObject({ status: "error" });
    expect(await a.saveTask(projectId, null, idle, fd({ title: "Bad milestone", milestoneId: otherMilestone.id }))).toMatchObject({ status: "error" });
    await denied(a.saveTask(otherProjectId, null, idle, fd({ title: "Other project task" })));
    // Editing a task by id from another project through this project's form is refused too.
    const foreign = await testDb.task.create({ data: { projectId: otherProjectId, title: "Foreign" } });
    await denied(a.saveTask(projectId, foreign.id, idle, fd({ title: "Hijacked" })));
    expect((await testDb.task.findUniqueOrThrow({ where: { id: foreign.id } })).title).toBe("Foreign");
  });

  it("can't change the budget or client of a project they lead", async () => {
    await as(pm);
    await testDb.project.update({ where: { id: projectId }, data: { budget: 500000 } });
    const r = await a.updateProject(projectId, idle, fd({ name: "Renamed by PM", status: "IN_DEVELOPMENT", priority: "HIGH", budget: "1", organizationId: orgB }));
    expect(r.status).toBe("success");
    const p = await testDb.project.findUniqueOrThrow({ where: { id: projectId } });
    expect(p).toMatchObject({ name: "Renamed by PM", budget: 500000, organizationId: orgA, managerId: pm.id });
  });

  it("progress follows the task board", async () => {
    await as(pm);
    await a.setTaskStatus(otherTaskId, idle, fd({ status: "DONE" }));
    const p = await testDb.project.findUniqueOrThrow({ where: { id: projectId } });
    const [total, done] = await Promise.all([testDb.task.count({ where: { projectId } }), testDb.task.count({ where: { projectId, status: "DONE" } })]);
    expect(p.progress).toBe(Math.round((done / total) * 100));
  });

  it("removing a member unassigns their open tasks", async () => {
    await as(pm);
    await testDb.projectMember.create({ data: { projectId, userId: outsider.id } });
    const t = await testDb.task.create({ data: { projectId, title: "Outsider work", assigneeId: outsider.id } });
    await a.removeMember(projectId, outsider.id);
    expect((await testDb.task.findUniqueOrThrow({ where: { id: t.id } })).assigneeId).toBeNull();
  });
});

describe("the client", () => {
  it("can request changes and review, but never edit internal work", async () => {
    await as(clientA);
    expect(await a.createChangeRequest(projectId, idle, fd({ title: "New logo colour", description: "Please use the darker orange." }))).toMatchObject({ status: "success" });
    await denied(a.saveTask(projectId, null, idle, fd({ title: "Client task" })));
    await denied(a.setTaskStatus(devTaskId, idle, fd({ status: "DONE" })));
    await denied(a.addTaskComment(devTaskId, idle, fd({ body: "Client comment" })));
    await denied(a.postUpdate(projectId, idle, fd({ period: "Week 1", summary: "Client-written update" })));
    const cr = await testDb.changeRequest.findFirstOrThrow({ where: { projectId } });
    await denied(a.respondChangeRequest(cr.id, idle, fd({ status: "DONE", response: "Self-approved" })));
  });

  it("approves a deliverable exactly once", async () => {
    const d = await testDb.deliverable.create({ data: { projectId, title: "Homepage design" } });
    await as(clientA);
    expect(await a.reviewDeliverable(d.id, idle, fd({ decision: "changes" }))).toMatchObject({ status: "error" }); // note required
    expect(await a.reviewDeliverable(d.id, idle, fd({ decision: "approve" }))).toMatchObject({ status: "success" });
    expect(await a.reviewDeliverable(d.id, idle, fd({ decision: "changes", note: "Changed my mind" }))).toMatchObject({ status: "error" });
    expect(await testDb.deliverable.findUniqueOrThrow({ where: { id: d.id } })).toMatchObject({ status: "APPROVED", reviewedById: clientA.id });
    await as(clientB);
    await denied(a.reviewDeliverable(d.id, idle, fd({ decision: "approve" })));
  });

  it("can only approve milestones that are waiting for them", async () => {
    const planned = await testDb.milestone.create({ data: { projectId, title: "Planned", requiresClientApproval: true } });
    const ready = await testDb.milestone.create({ data: { projectId, title: "Ready", requiresClientApproval: true, status: "AWAITING_APPROVAL" } });
    await as(clientA);
    expect(await a.reviewMilestone(planned.id, idle, fd({ decision: "approve" }))).toMatchObject({ status: "error" });
    expect(await a.reviewMilestone(ready.id, idle, fd({ decision: "approve" }))).toMatchObject({ status: "success" });
    expect((await testDb.milestone.findUniqueOrThrow({ where: { id: ready.id } })).approvedById).toBe(clientA.id);
    // The team can't quietly undo an approval.
    await as(pm);
    await a.saveMilestone(projectId, ready.id, idle, fd({ title: "Ready", status: "PLANNED", order: "0" }));
    expect((await testDb.milestone.findUniqueOrThrow({ where: { id: ready.id } })).status).toBe("APPROVED");
  });

  it("loses access when the project is archived", async () => {
    await as(owner);
    await expect(a.archiveProject(projectId, idle, fd({ confirm: "on" }))).rejects.toMatchObject({ message: "NEXT_REDIRECT" });
    await as(clientA);
    await denied(a.createChangeRequest(projectId, idle, fd({ title: "After archive", description: "Should be refused now." })));
    await as(pm);
    await denied(a.saveTask(projectId, null, idle, fd({ title: "After archive" })));
  });
});

describe("owner", () => {
  it("creates a project with an ID and is redirected to it", async () => {
    await as(owner);
    await expect(a.createProject(idle, fd({ name: "Owner project", status: "PLANNING", priority: "MEDIUM", organizationId: orgA, managerId: pm.id, budget: "1200.50", currency: "egp" }))).rejects.toMatchObject({
      message: "NEXT_REDIRECT",
    });
    const p = await testDb.project.findFirstOrThrow({ where: { name: "Owner project", organizationId: orgA } });
    expect(p).toMatchObject({ budget: 120050, currency: "EGP", managerId: pm.id });
    expect(p.publicId).toMatch(/^TEST-project-/);
  });
});
