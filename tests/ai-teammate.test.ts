/**
 * The AI teammate: who can add it, that it can never sign in, and that assigning or
 * commenting on its task runs Claude and posts the result (the SDK is mocked).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createSession } from "@/lib/auth/session-store";
import { cleanupTestUsers, makeUser, testDb } from "./helpers";

let cookieValue: string | undefined;
const pending: Promise<unknown>[] = [];
const streamCalls: { messages: { role: string; content: unknown }[]; model: string }[] = [];
let nextReply: { text: string; stop_reason: string } = { text: "## Plan\nDone.", stop_reason: "end_turn" };

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieValue && name === "zdev_session" ? { name, value: cookieValue } : undefined),
    set: () => {},
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.13" }),
}));
vi.mock("next/server", () => ({ after: (fn: () => Promise<unknown>) => pending.push(fn()) }));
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
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {
    status?: number;
  }
  class Anthropic {
    static APIError = APIError;
    static AuthenticationError = class extends APIError {};
    static RateLimitError = class extends APIError {};
    beta = {
      messages: {
        stream: (params: { messages: { role: string; content: unknown }[]; model: string }) => {
          streamCalls.push(params);
          return {
            finalMessage: async () => ({
              model: params.model,
              stop_reason: nextReply.stop_reason,
              content: [{ type: "text", text: nextReply.text }],
              usage: { input_tokens: 10, output_tokens: 20 },
            }),
          };
        },
      },
    };
  }
  return { default: Anthropic };
});

const projects = await import("@/app/portal/projects/actions");
const people = await import("@/app/portal/people/actions");
const { login } = await import("@/lib/auth/actions");
const { AuthorizationError } = await import("@/lib/auth/dal");

const idle = { status: "idle" } as const;
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const settle = async () => {
  await Promise.all(pending.splice(0));
};

type U = Awaited<ReturnType<typeof makeUser>>;
let owner: U, pm: U, dev: U;
let projectId: string;

async function as(u: U) {
  cookieValue = (await createSession(testDb, u.id)).token;
}
const aiUser = () => testDb.user.findFirstOrThrow({ where: { isAi: true } });

beforeAll(async () => {
  process.env.ANTHROPIC_API_KEY = "test-key";
  await testDb.user.deleteMany({ where: { isAi: true, publicId: { startsWith: "TEST-" } } });
  [owner, pm, dev] = await Promise.all([makeUser("OWNER"), makeUser("PROJECT_MANAGER"), makeUser("DEVELOPER")]);
  projectId = (await testDb.project.create({ data: { publicId: `TEST-PRJ-AI-${Date.now()}`, name: "AI project", description: "Gym booking app", managerId: pm.id } })).id;
});
beforeEach(() => {
  cookieValue = undefined;
});
afterAll(async () => {
  await testDb.project.deleteMany({ where: { publicId: { startsWith: "TEST-" } } });
  await testDb.notification.deleteMany({ where: { user: { publicId: { startsWith: "TEST-" } } } });
  await cleanupTestUsers();
  delete process.env.ANTHROPIC_API_KEY;
  await testDb.$disconnect();
});

describe("adding the AI teammate", () => {
  it("only the owner can add it, and only once", async () => {
    for (const u of [pm, dev]) {
      await as(u);
      await expect(people.createAiTeammate()).rejects.toBeInstanceOf(AuthorizationError);
    }
    await as(owner);
    expect(await people.createAiTeammate()).toMatchObject({ status: "success" });
    expect(await people.createAiTeammate()).toMatchObject({ status: "error" });
    const ai = await aiUser();
    expect(ai).toMatchObject({ role: "DEVELOPER", status: "ACTIVE", passwordHash: null });
  });

  it("can never sign in or get a reset link", async () => {
    const ai = await aiUser();
    await testDb.user.update({ where: { id: ai.id }, data: { passwordHash: "$argon2id$v=19$m=19456,t=2,p=1$x$y" } });
    expect(await login(idle, fd({ identifier: ai.publicId, password: "anything-at-all-123" }))).toMatchObject({ status: "error" });
    await testDb.user.update({ where: { id: ai.id }, data: { passwordHash: null } });
    await as(owner);
    expect(await people.createResetLink(ai.id)).toMatchObject({ status: "error" });
  });
});

describe("working on tasks", () => {
  it("runs when a task is assigned to it, posts the result and moves the task to review", async () => {
    const ai = await aiUser();
    await testDb.projectMember.create({ data: { projectId, userId: ai.id } });
    await as(pm);
    await expect(
      projects.saveTask(projectId, null, idle, fd({ title: "Write the booking API spec", description: "Endpoints for classes", status: "TODO", priority: "HIGH", assigneeId: ai.id })),
    ).rejects.toMatchObject({ url: expect.stringContaining("?created=1") });
    await settle();
    const task = await testDb.task.findFirstOrThrow({ where: { projectId, title: "Write the booking API spec" }, include: { comments: true } });
    expect(task.status).toBe("IN_REVIEW");
    expect(task.aiRunAt).toBeNull();
    expect(task.comments).toHaveLength(1);
    expect(task.comments[0]).toMatchObject({ authorId: ai.id, body: "## Plan\nDone." });
    const sent = streamCalls.at(-1)!;
    expect(sent.model).toBe("claude-opus-5-5");
    expect(String(sent.messages[0].content)).toContain("Gym booking app");
    expect(await testDb.notification.count({ where: { userId: pm.id, type: "task.ai_done" } })).toBe(1);
  });

  it("answers a follow-up comment with the earlier thread as context", async () => {
    const ai = await aiUser();
    const task = await testDb.task.findFirstOrThrow({ where: { projectId, assigneeId: ai.id } });
    nextReply = { text: "Updated with pagination.", stop_reason: "end_turn" };
    await as(pm);
    expect(await projects.addTaskComment(task.id, idle, fd({ body: "Add pagination please" }))).toMatchObject({ status: "success" });
    await settle();
    const sent = streamCalls.at(-1)!;
    expect(sent.messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(String(sent.messages[2].content)).toContain("Add pagination please");
    const comments = await testDb.taskComment.findMany({ where: { taskId: task.id }, orderBy: { createdAt: "asc" } });
    expect(comments.at(-1)).toMatchObject({ authorId: ai.id, body: "Updated with pagination." });
  });

  it("only people who manage tasks can start it by hand", async () => {
    const ai = await aiUser();
    const task = await testDb.task.findFirstOrThrow({ where: { projectId, assigneeId: ai.id } });
    await as(dev);
    await expect(projects.runAiOnTask(task.id)).rejects.toBeInstanceOf(AuthorizationError);
    const before = streamCalls.length;
    await as(pm);
    expect(await projects.runAiOnTask(task.id)).toMatchObject({ status: "success" });
    await settle();
    expect(streamCalls.length).toBe(before + 1);
  });

  it("explains a missing API key instead of failing silently", async () => {
    const ai = await aiUser();
    const task = await testDb.task.create({ data: { projectId, title: "No key task", assigneeId: ai.id } });
    delete process.env.ANTHROPIC_API_KEY;
    await as(pm);
    await projects.runAiOnTask(task.id);
    await settle();
    process.env.ANTHROPIC_API_KEY = "test-key";
    const c = await testDb.taskComment.findFirstOrThrow({ where: { taskId: task.id } });
    expect(c.body).toContain("ANTHROPIC_API_KEY");
  });
});
