import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { notify, projectLeadIds } from "@/lib/notify";

// The AI teammate: a team account (isAi) that can be assigned tasks like anyone else.
// When a task is assigned to it, or someone comments on one of its tasks, it reads
// the task, the project brief and the discussion, does the work with Claude, posts the
// result as a task comment and moves the task to "In review" for a person to check.
// It never signs in, never sees finance, and only reads the task it was given.

export const AI_MODEL = "claude-opus-5-5";
const RUN_GUARD_MS = 5 * 60_000;

export function aiConfigured() {
  return !!process.env.ANTHROPIC_API_KEY;
}

export async function getAiTeammate() {
  return db.user.findFirst({ where: { isAi: true }, select: { id: true, name: true, publicId: true, status: true } });
}

const SYSTEM = `You are Claude, the AI member of the Z.Dev team. Z.Dev is a software studio that builds websites, web applications, business systems, dashboards and automation for clients.

A teammate assigned you a task in the Z.Dev portal. Do the work and reply with the result itself, ready for a person to review and use. Depending on the task that might be code (complete files, with the file path above each block), a plan, a technical spec, a database design, copy for a page, test cases, or a review.

How to work:
- Start with one or two sentences saying what you delivered.
- Then the deliverable. Use Markdown headings, lists and fenced code blocks.
- End with a short "Needs from the team" section only if something is missing that you could not reasonably assume (access, a decision, content from the client). Name your assumptions there too.
- You can't open the repository, run code, browse, deploy, or contact the client. Don't claim you did. Where the work needs those, give the exact steps or commands for a person to run.
- Never invent client facts, results, statistics or testimonials. If a detail is unknown, leave a clear placeholder like [client logo].
- If the latest comment is a question or change request from a teammate, answer that, building on your earlier work in the thread.
- Keep it as long as the task needs and no longer.`;

type Trigger = "assigned" | "comment" | "manual";

/** Runs the AI teammate on one task. Safe to call from after(); never throws. */
export async function runAiTask(taskId: string, trigger: Trigger, requestedById: string | null) {
  const ai = await getAiTeammate();
  if (!ai || ai.status !== "ACTIVE") return;

  // Claim the task: only one run at a time, and only if it's still assigned to the AI.
  const claimed = await db.task.updateMany({
    where: {
      id: taskId,
      assigneeId: ai.id,
      OR: [{ aiRunAt: null }, { aiRunAt: { lt: new Date(Date.now() - RUN_GUARD_MS) } }],
    },
    data: { aiRunAt: new Date() },
  });
  if (!claimed.count) return;

  const task = await db.task.findUniqueOrThrow({
    where: { id: taskId },
    include: {
      project: { select: { id: true, publicId: true, name: true, description: true, status: true } },
      milestone: { select: { title: true, description: true } },
      comments: { orderBy: { createdAt: "asc" }, take: 30, include: { author: { select: { name: true, isAi: true } } } },
    },
  });
  const link = `/portal/projects/${task.projectId}/tasks/${task.id}`;
  const leads = await projectLeadIds(db, task.projectId);
  const people = [...new Set([...leads, requestedById])];

  const post = async (body: string, status?: "IN_PROGRESS" | "IN_REVIEW") => {
    await db.$transaction(async (tx) => {
      await tx.taskComment.create({ data: { taskId, authorId: ai.id, body, visibility: "INTERNAL" } });
      if (status) await tx.task.update({ where: { id: taskId }, data: { status } });
    });
  };

  if (!aiConfigured()) {
    await post("I can't work yet: the owner needs to add an Anthropic API key (ANTHROPIC_API_KEY) to the site's settings.");
    await db.task.update({ where: { id: taskId }, data: { aiRunAt: null } });
    return;
  }

  if (task.status === "TODO" || task.status === "BLOCKED") await db.task.update({ where: { id: taskId }, data: { status: "IN_PROGRESS" } });

  const brief = [
    `Project: ${task.project.name} (${task.project.publicId})`,
    task.project.description ? `Project brief:\n${task.project.description}` : null,
    task.milestone ? `Milestone: ${task.milestone.title}${task.milestone.description ? `\n${task.milestone.description}` : ""}` : null,
    `Task: ${task.title}`,
    `Priority: ${task.priority}${task.dueDate ? ` · Due ${task.dueDate.toISOString().slice(0, 10)}` : ""}`,
    `Task details:\n${task.description?.trim() || "(none given)"}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  // Earlier discussion becomes the conversation, so follow-up comments build on the last answer.
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: brief }];
  for (const c of task.comments) {
    const role = c.author.isAi ? "assistant" : "user";
    const text = c.author.isAi ? c.body : `${c.author.name} commented:\n${c.body}`;
    const last = messages[messages.length - 1];
    if (last.role === role && typeof last.content === "string") last.content += `\n\n${text}`;
    else messages.push({ role, content: text });
  }
  if (messages[messages.length - 1].role === "assistant") {
    messages.push({ role: "user", content: "Please review your last answer against the task and improve or finish it." });
  }

  try {
    const client = new Anthropic();
    const stream = client.beta.messages.stream({
      model: AI_MODEL,
      max_tokens: 32000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium" },
      system: SYSTEM,
      messages,
    });
    const message = await stream.finalMessage();
    if (message.stop_reason === "refusal") {
      await post("I can't help with this task as written. Could someone rephrase it or split it into smaller steps?", "IN_REVIEW");
    } else {
      const text = message.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
        .map((b) => b.text)
        .join("\n\n")
        .trim();
      const cut = message.stop_reason === "max_tokens" ? "\n\n_(I hit my length limit here. Comment \"continue\" and I'll pick up where I stopped.)_" : "";
      await post((text || "I couldn't produce a result for this task.") + cut, "IN_REVIEW");
    }
    await audit(db, {
      actorId: ai.id,
      action: "ai.task_run",
      entityType: "Task",
      entityId: taskId,
      after: { trigger, model: message.model, inputTokens: message.usage.input_tokens, outputTokens: message.usage.output_tokens },
    });
    await notify(db, people, { type: "task.ai_done", title: `${ai.name} finished work on ${task.title}`, body: "Ready for your review.", link }, ai.id);
  } catch (err) {
    const reason =
      err instanceof Anthropic.AuthenticationError
        ? "the Anthropic API key was rejected. Check ANTHROPIC_API_KEY."
        : err instanceof Anthropic.RateLimitError
          ? "the Anthropic account hit its rate or spend limit. Try again later."
          : err instanceof Anthropic.APIError
            ? `the Claude API returned an error (${err.status ?? "network"}).`
            : "something went wrong on our side.";
    await post(`I couldn't finish this: ${reason} Use "Ask Claude to work on this" to try again.`);
    await notify(db, people, { type: "task.ai_failed", title: `${ai.name} couldn't finish ${task.title}`, link }, ai.id);
    console.error("AI teammate run failed", err);
  } finally {
    await db.task.update({ where: { id: taskId }, data: { aiRunAt: null } });
  }
}
