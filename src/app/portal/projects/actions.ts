"use server";

import { redirect } from "next/navigation";
import type { PrismaClient } from "@/generated/prisma/client";
import { audit } from "@/lib/audit";
import { AuthorizationError, authorize } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { fail, type FormState, ok as okState } from "@/lib/form-state";
import { refresh } from "next/cache";
import { after } from "next/server";
import { runAiTask } from "@/lib/ai/teammate";
import { nextPublicId } from "@/lib/ids";
import { canUpdateTask, type ProjectAccess } from "@/lib/projects/access";
import { loadProjectAccess } from "@/lib/projects/load";
import { clientContactIds, notify, projectLeadIds } from "@/lib/notify";
import { checkUpload } from "@/lib/files/policy";
import { storeFile } from "@/lib/files/storage";
import { requestMeta } from "@/lib/request";
import { firstError } from "@/lib/validation/content";
import {
  changeRequestSchema,
  changeResponseSchema,
  commentSchema,
  deliverableSchema,
  memberSchema,
  milestoneSchema,
  projectSchema,
  reviewSchema,
  taskSchema,
  taskStatusSchema,
  updateSchema,
  PROJECT_STATUSES,
} from "@/lib/validation/projects";
import { z } from "zod";

// Every action re-loads the project and checks the caller's access to it on the
// server. IDs inside the form (assignee, milestone, member) are checked to
// belong to the same project, so a forged form can't reach across projects.

type Flag = keyof Omit<ProjectAccess, "asClient">;
const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);
const toDate = (s?: string) => (s ? new Date(`${s}T00:00:00Z`) : null);
const ip = async () => (await requestMeta()).ip;

async function gate(projectId: string, need: Flag | "client") {
  const me = await authorize();
  const loaded = await loadProjectAccess(me, projectId);
  if (!loaded) throw new AuthorizationError();
  const { access } = loaded;
  const allowed = need === "client" ? access.asClient : !access.asClient && access[need];
  if (!allowed) throw new AuthorizationError();
  return { me, ...loaded };
}

/** Finds the project a child record belongs to, then gates on it. */
async function gateVia(kind: "task" | "milestone" | "deliverable" | "changeRequest", id: string, need: Flag | "client") {
  if (!isUuid(id)) throw new AuthorizationError();
  const row = await (db[kind] as unknown as { findUnique: (a: object) => Promise<{ projectId: string } | null> }).findUnique({
    where: { id },
    select: { projectId: true },
  });
  if (!row) throw new AuthorizationError();
  return gate(row.projectId, need);
}

async function isTeamMember(projectId: string, userId: string) {
  const p = await db.project.findUnique({ where: { id: projectId }, select: { managerId: true, members: { where: { userId }, select: { id: true } } } });
  return !!p && (p.managerId === userId || p.members.length > 0);
}

async function milestoneInProject(projectId: string, milestoneId?: string) {
  if (!milestoneId) return true;
  return (await db.milestone.count({ where: { id: milestoneId, projectId } })) === 1;
}

/** Progress follows the task board once a project has tasks. */
async function recomputeProgress(tx: Pick<PrismaClient, "task" | "project">, projectId: string) {
  const [total, done] = await Promise.all([
    tx.task.count({ where: { projectId } }),
    tx.task.count({ where: { projectId, status: "DONE" } }),
  ]);
  if (total > 0) await tx.project.update({ where: { id: projectId }, data: { progress: Math.round((done / total) * 100) } });
}

async function validManager(id: string | undefined) {
  if (!id) return true;
  const u = await db.user.findUnique({ where: { id }, select: { role: true, status: true } });
  return !!u && (u.role === "OWNER" || u.role === "PROJECT_MANAGER") && u.status !== "DEACTIVATED";
}

async function validOrg(id: string | undefined) {
  if (!id) return true;
  return (await db.clientOrganization.count({ where: { id, archivedAt: null } })) === 1;
}


/** Success result that also re-renders the current page with the new data. */
function ok(message?: string, link?: string): FormState {
  refresh();
  return okState(message, link);
}

async function askClientApproval(projectId: string, title: string, actorId: string) {
  const proj = await db.project.findUniqueOrThrow({ where: { id: projectId }, select: { name: true, organizationId: true } });
  await notify(db, await clientContactIds(db, proj.organizationId), { type: "milestone.approval", title: `Please review: ${title}`, body: proj.name, link: `/portal/projects/${projectId}` }, actorId);
}

// ── Projects ──

export async function createProject(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("projects.create");
  const parsed = projectSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const d = parsed.data;
  // Someone who can't manage every project leads what they create, so they can still see it.
  const managerId = me.permissions.has("projects.manage_all") ? d.managerId : me.id;
  if (!(await validManager(managerId))) return fail("Choose an owner or project manager to lead it.");
  if (!(await validOrg(d.organizationId))) return fail("That client company doesn't exist.");

  const created = await db.$transaction(async (tx) => {
    const publicId = await nextPublicId(tx, "project");
    const p = await tx.project.create({
      data: {
        publicId,
        name: d.name,
        description: d.description ?? null,
        organizationId: d.organizationId ?? null,
        managerId: managerId ?? null,
        status: d.status,
        priority: d.priority,
        startDate: toDate(d.startDate),
        dueDate: toDate(d.dueDate),
        budget: d.budget ?? null,
        currency: d.currency,
        progress: d.progress ?? 0,
      },
    });
    await audit(tx, { actorId: me.id, action: "project.create", entityType: "Project", entityId: p.id, after: p, ip: await ip() });
    return p;
  });
  redirect(`/portal/projects/${created.id}?created=1`);
}

export async function updateProject(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me, project } = await gate(projectId, "manage");
  const parsed = projectSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const d = parsed.data;
  const canReassign = me.permissions.has("projects.manage_all");
  const managerId = canReassign ? (d.managerId ?? null) : project.managerId;
  if (canReassign && !(await validManager(d.managerId))) return fail("Choose an owner or project manager to lead it.");
  if (!(await validOrg(d.organizationId))) return fail("That client company doesn't exist.");
  // Budgets are business data: only people who manage every project change them.
  const budget = canReassign ? (d.budget ?? null) : project.budget;
  const hasTasks = (await db.task.count({ where: { projectId } })) > 0;
  const data = {
    name: d.name,
    description: d.description ?? null,
    organizationId: canReassign ? (d.organizationId ?? null) : project.organizationId,
    managerId,
    status: d.status,
    priority: d.priority,
    startDate: toDate(d.startDate),
    dueDate: toDate(d.dueDate),
    budget,
    currency: d.currency,
    progress: hasTasks ? project.progress : (d.progress ?? project.progress),
  };
  const after = await db.project.update({ where: { id: projectId }, data });
  await audit(db, { actorId: me.id, action: "project.update", entityType: "Project", entityId: projectId, before: project, after, ip: await ip() });
  return ok("Project saved.");
}

export async function archiveProject(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me } = await gate(projectId, "archive");
  if (formData.get("confirm") !== "on") return fail("Tick the box to confirm.");
  await db.project.update({ where: { id: projectId }, data: { archivedAt: new Date() } });
  await audit(db, { actorId: me.id, action: "project.archive", entityType: "Project", entityId: projectId, ip: await ip() });
  redirect("/portal/projects");
}

export async function restoreProject(projectId: string) {
  const { me, project } = await gate(projectId, "archive");
  if (!project.archivedAt) return;
  await db.project.update({ where: { id: projectId }, data: { archivedAt: null } });
  await audit(db, { actorId: me.id, action: "project.restore", entityType: "Project", entityId: projectId, ip: await ip() });
  refresh();
}

/**
 * Permanently deletes a project and its work (milestones, tasks, comments, updates,
 * deliverables, change requests, files). Owner only (projects.delete). Refused while
 * the project has issued invoices: those are financial records, so archive instead.
 * Draft invoices are deleted; expenses are kept and unlinked. The ZDEV-PRJ ID is
 * never reused.
 */
export async function deleteProject(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me, project } = await gate(projectId, "archive");
  if (!me.permissions.has("projects.delete")) throw new AuthorizationError();
  if (String(formData.get("confirmId") ?? "").trim().toUpperCase() !== project.publicId) return fail(`Type ${project.publicId} to confirm.`);
  const issued = await db.invoice.count({ where: { projectId, status: { not: "DRAFT" } } });
  if (issued) return fail(`This project has ${issued} issued invoice${issued === 1 ? "" : "s"}. Archive it instead, so the financial records keep their project.`);
  await db.$transaction(async (tx) => {
    await tx.invoice.deleteMany({ where: { projectId, status: "DRAFT" } });
    await tx.deliverable.deleteMany({ where: { projectId } });
    await tx.file.deleteMany({ where: { projectId } });
    await tx.project.delete({ where: { id: projectId } });
    await audit(tx, {
      actorId: me.id,
      action: "project.delete",
      entityType: "Project",
      entityId: projectId,
      before: { publicId: project.publicId, name: project.name },
      ip: await ip(),
    });
  });
  redirect("/portal/projects?deleted=1");
}

const quickStatusSchema = z.object({ status: z.enum(PROJECT_STATUSES) });

/** Status change from the project list (no full form). */
export async function setProjectStatus(projectId: string, formData: FormData): Promise<void> {
  const { me, project } = await gate(projectId, "manage");
  const parsed = quickStatusSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || parsed.data.status === project.status) return;
  await db.project.update({ where: { id: projectId }, data: { status: parsed.data.status } });
  await audit(db, {
    actorId: me.id,
    action: "project.status",
    entityType: "Project",
    entityId: projectId,
    before: { status: project.status },
    after: parsed.data,
    ip: await ip(),
  });
  refresh();
}

/** Status change from a task list or board card. Same rules as setTaskStatus. */
export async function quickTaskStatus(taskId: string, formData: FormData): Promise<void> {
  await setTaskStatus(taskId, { status: "idle" }, formData);
}

export async function addMember(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me } = await gate(projectId, "manage");
  const parsed = memberSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const u = await db.user.findUnique({ where: { id: parsed.data.userId }, select: { role: true, status: true, name: true } });
  if (!u || u.role === "CLIENT" || u.status === "DEACTIVATED") return fail("Choose an active team member.");
  await db.projectMember.upsert({
    where: { projectId_userId: { projectId, userId: parsed.data.userId } },
    create: { projectId, userId: parsed.data.userId, projectRole: parsed.data.projectRole ?? null },
    update: { projectRole: parsed.data.projectRole ?? null },
  });
  await audit(db, { actorId: me.id, action: "project.member_add", entityType: "Project", entityId: projectId, after: parsed.data, ip: await ip() });
  const proj = await db.project.findUniqueOrThrow({ where: { id: projectId }, select: { name: true } });
  await notify(db, [parsed.data.userId], { type: "project.added", title: `You were added to ${proj.name}`, link: `/portal/projects/${projectId}` }, me.id);
  return ok(`${u.name} added to the team.`);
}

export async function removeMember(projectId: string, userId: string) {
  const { me } = await gate(projectId, "manage");
  if (!isUuid(userId)) throw new AuthorizationError();
  await db.$transaction(async (tx) => {
    await tx.projectMember.deleteMany({ where: { projectId, userId } });
    // Their open tasks go back to the unassigned pile rather than staying with someone who can't see them.
    await tx.task.updateMany({ where: { projectId, assigneeId: userId, status: { not: "DONE" } }, data: { assigneeId: null } });
    await audit(tx, { actorId: me.id, action: "project.member_remove", entityType: "Project", entityId: projectId, after: { userId }, ip: await ip() });
  });
  refresh();
}

// ── Milestones ──

export async function saveMilestone(projectId: string, milestoneId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me } = await gate(projectId, "manage");
  const parsed = milestoneSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const d = parsed.data;
  const data = { title: d.title, description: d.description ?? null, dueDate: toDate(d.dueDate), requiresClientApproval: d.requiresClientApproval, order: d.order };
  if (milestoneId) {
    const before = await db.milestone.findFirst({ where: { id: milestoneId, projectId } });
    if (!before) throw new AuthorizationError();
    // The client's decision can't be overwritten from the team side.
    const status = before.status === "APPROVED" && d.status !== "DONE" ? "APPROVED" : d.status;
    const after = await db.milestone.update({ where: { id: milestoneId }, data: { ...data, status } });
    await audit(db, { actorId: me.id, action: "milestone.update", entityType: "Milestone", entityId: milestoneId, before, after, ip: await ip() });
    if (after.status === "AWAITING_APPROVAL" && after.requiresClientApproval && before.status !== "AWAITING_APPROVAL") await askClientApproval(projectId, after.title, me.id);
    return ok("Milestone saved.");
  }
  const status = d.status === "APPROVED" ? "PLANNED" : d.status;
  const m = await db.milestone.create({ data: { ...data, status, projectId } });
  await audit(db, { actorId: me.id, action: "milestone.create", entityType: "Milestone", entityId: m.id, after: m, ip: await ip() });
  if (m.status === "AWAITING_APPROVAL" && m.requiresClientApproval) await askClientApproval(projectId, m.title, me.id);
  return ok("Milestone added.");
}

export async function deleteMilestone(milestoneId: string) {
  const { me, project } = await gateVia("milestone", milestoneId, "manage");
  await db.$transaction(async (tx) => {
    await tx.task.updateMany({ where: { milestoneId }, data: { milestoneId: null } });
    await tx.deliverable.updateMany({ where: { milestoneId }, data: { milestoneId: null } });
    const before = await tx.milestone.delete({ where: { id: milestoneId } });
    await audit(tx, { actorId: me.id, action: "milestone.delete", entityType: "Milestone", entityId: milestoneId, before, ip: await ip() });
  });
  redirect(`/portal/projects/${project.id}`);
}

// ── Tasks ──

export async function saveTask(projectId: string, taskId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me } = await gate(projectId, "manageTasks");
  const parsed = taskSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const d = parsed.data;
  if (d.assigneeId && !(await isTeamMember(projectId, d.assigneeId))) return fail("Add that person to the project team first.");
  if (!(await milestoneInProject(projectId, d.milestoneId))) return fail("That milestone isn't part of this project.");
  const data = {
    title: d.title,
    description: d.description ?? null,
    status: d.status,
    priority: d.priority,
    assigneeId: d.assigneeId ?? null,
    milestoneId: d.milestoneId ?? null,
    dueDate: toDate(d.dueDate),
    estimateHours: d.estimateHours ?? null,
  };
  let id = taskId;
  let handToAi = false;
  const aiAssignee = data.assigneeId ? await db.user.findFirst({ where: { id: data.assigneeId, isAi: true }, select: { id: true } }) : null;
  await db.$transaction(async (tx) => {
    if (taskId) {
      const before = await tx.task.findFirst({ where: { id: taskId, projectId } });
      if (!before) throw new AuthorizationError();
      const after = await tx.task.update({ where: { id: taskId }, data });
      await audit(tx, { actorId: me.id, action: "task.update", entityType: "Task", entityId: taskId, before, after, ip: await ip() });
      if (data.assigneeId && data.assigneeId !== before.assigneeId) {
        handToAi = !!aiAssignee;
        await notify(tx, [data.assigneeId], { type: "task.assigned", title: `Task assigned to you: ${data.title}`, link: `/portal/projects/${projectId}/tasks/${taskId}` }, me.id);
      }
    } else {
      const t = await tx.task.create({ data: { ...data, projectId } });
      id = t.id;
      handToAi = !!aiAssignee;
      await audit(tx, { actorId: me.id, action: "task.create", entityType: "Task", entityId: t.id, after: t, ip: await ip() });
      await notify(tx, [data.assigneeId], { type: "task.assigned", title: `Task assigned to you: ${data.title}`, link: `/portal/projects/${projectId}/tasks/${t.id}` }, me.id);
    }
    await recomputeProgress(tx, projectId);
  });
  // The AI teammate starts as soon as a task is handed to it; the result arrives as a comment.
  if (handToAi && id) {
    const taskIdForAi = id;
    after(() => runAiTask(taskIdForAi, "assigned", me.id));
  }
  if (!taskId) redirect(`/portal/projects/${projectId}/tasks/${id}?created=1`);
  return ok(handToAi ? "Task saved. Claude is working on it; refresh in a minute or two." : "Task saved.");
}

export async function setTaskStatus(taskId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  if (!isUuid(taskId)) throw new AuthorizationError();
  const task = await db.task.findUnique({ where: { id: taskId } });
  if (!task) throw new AuthorizationError();
  const { me, access, actor } = await gate(task.projectId, "view");
  if (!canUpdateTask(actor, access, task)) throw new AuthorizationError();
  const parsed = taskStatusSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Choose a status.");
  await db.$transaction(async (tx) => {
    await tx.task.update({ where: { id: taskId }, data: { status: parsed.data.status } });
    await audit(tx, { actorId: me.id, action: "task.status", entityType: "Task", entityId: taskId, before: { status: task.status }, after: parsed.data, ip: await ip() });
    await recomputeProgress(tx, task.projectId);
  });
  return ok("Status updated.");
}

export async function deleteTask(taskId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me, project } = await gateVia("task", taskId, "manageTasks");
  if (formData.get("confirm") !== "on") return fail("Tick the box to confirm deletion.");
  await db.$transaction(async (tx) => {
    const before = await tx.task.delete({ where: { id: taskId } });
    await audit(tx, { actorId: me.id, action: "task.delete", entityType: "Task", entityId: taskId, before, ip: await ip() });
    await recomputeProgress(tx, project.id);
  });
  redirect(`/portal/projects/${project.id}/tasks`);
}

export async function addTaskComment(taskId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me } = await gateVia("task", taskId, "view");
  const parsed = commentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  // Task comments are internal; clients use change requests instead.
  await db.taskComment.create({ data: { taskId, authorId: me.id, body: parsed.data.body, visibility: "INTERNAL" } });
  const task = await db.task.findUniqueOrThrow({ where: { id: taskId }, select: { title: true, assigneeId: true, projectId: true } });
  await notify(db, [task.assigneeId], { type: "task.comment", title: `${me.name} commented on ${task.title}`, body: parsed.data.body.slice(0, 140), link: `/portal/projects/${task.projectId}/tasks/${taskId}` }, me.id);
  // A comment on the AI teammate's task is a follow-up for it: it answers in the thread.
  if (task.assigneeId && (await db.user.count({ where: { id: task.assigneeId, isAi: true } }))) {
    after(() => runAiTask(taskId, "comment", me.id));
    return ok("Comment added. Claude will reply here shortly.");
  }
  return ok("Comment added.");
}

/** "Ask Claude to work on this": re-runs the AI teammate on a task assigned to it. */
export async function runAiOnTask(taskId: string): Promise<FormState> {
  if (!isUuid(taskId)) throw new AuthorizationError();
  const task = await db.task.findUnique({ where: { id: taskId }, select: { projectId: true, assigneeId: true } });
  if (!task) throw new AuthorizationError();
  const { me } = await gate(task.projectId, "manageTasks");
  const ai = task.assigneeId ? await db.user.findFirst({ where: { id: task.assigneeId, isAi: true }, select: { id: true } }) : null;
  if (!ai) return fail("Assign the task to Claude first.");
  after(() => runAiTask(taskId, "manual", me.id));
  return ok("Claude is working on it. Refresh in a minute or two.");
}

// ── Progress updates and deliverables (team) ──

export async function postUpdate(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me } = await gate(projectId, "manage");
  const parsed = updateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const r = await db.progressReport.create({ data: { ...parsed.data, projectId, authorId: me.id } });
  await audit(db, { actorId: me.id, action: "update.post", entityType: "ProgressReport", entityId: r.id, after: r, ip: await ip() });
  if (r.visibleToClient) {
    const proj = await db.project.findUniqueOrThrow({ where: { id: projectId }, select: { name: true, organizationId: true } });
    await notify(db, await clientContactIds(db, proj.organizationId), { type: "project.update", title: `New update on ${proj.name}`, body: r.period, link: `/portal/projects/${projectId}` }, me.id);
  }
  return ok(parsed.data.visibleToClient ? "Update posted. The client can see it." : "Internal update posted.");
}

export async function addDeliverable(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me } = await gate(projectId, "manage");
  const parsed = deliverableSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  if (!(await milestoneInProject(projectId, parsed.data.milestoneId))) return fail("That milestone isn't part of this project.");
  const upload = formData.get("file");
  const file = upload instanceof File && upload.size > 0 ? upload : null;
  if (file) {
    const problem = checkUpload(file);
    if (problem) return fail(problem);
  }
  if (!file && !parsed.data.url) return fail("Attach a file or add a link for the client to review.");
  const d = await db.$transaction(async (tx) => {
    const stored = file ? await storeFile(tx, { file, uploadedById: me.id, projectId, visibility: "CLIENT" }) : null;
    const created = await tx.deliverable.create({
      data: {
        projectId,
        title: parsed.data.title,
        description: parsed.data.description ?? null,
        url: parsed.data.url ?? null,
        milestoneId: parsed.data.milestoneId ?? null,
        fileId: stored?.id ?? null,
      },
    });
    await audit(tx, { actorId: me.id, action: "deliverable.submit", entityType: "Deliverable", entityId: created.id, after: created, ip: await ip() });
    return created;
  });
  const proj = await db.project.findUniqueOrThrow({ where: { id: projectId }, select: { name: true, organizationId: true } });
  await notify(db, await clientContactIds(db, proj.organizationId), { type: "deliverable.submitted", title: `Ready for your review: ${d.title}`, body: proj.name, link: `/portal/projects/${projectId}` }, me.id);
  return ok("Deliverable sent to the client for review.");
}

export async function respondChangeRequest(changeId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me } = await gateVia("changeRequest", changeId, "manage");
  const parsed = changeResponseSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const before = await db.changeRequest.findUniqueOrThrow({ where: { id: changeId } });
  const after = await db.changeRequest.update({
    where: { id: changeId },
    data: { status: parsed.data.status, response: parsed.data.response ?? null, respondedAt: new Date() },
  });
  await audit(db, { actorId: me.id, action: "change_request.respond", entityType: "ChangeRequest", entityId: changeId, before, after, ip: await ip() });
  await notify(db, [before.requestedById], { type: "change_request.answered", title: `Z.Dev answered: ${before.title || "your change request"}`, link: `/portal/projects/${before.projectId}` }, me.id);
  return ok("Response saved. The client can see it.");
}

// ── Client actions ──

export async function reviewDeliverable(deliverableId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me } = await gateVia("deliverable", deliverableId, "client");
  const parsed = reviewSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const approve = parsed.data.decision === "approve";
  const done = await db.deliverable.updateMany({
    where: { id: deliverableId, status: "SUBMITTED" },
    data: { status: approve ? "APPROVED" : "CHANGES_REQUESTED", clientNote: parsed.data.note ?? null, reviewedById: me.id, reviewedAt: new Date() },
  });
  if (done.count !== 1) return fail("This has already been reviewed.");
  await audit(db, { actorId: me.id, action: approve ? "deliverable.approve" : "deliverable.changes", entityType: "Deliverable", entityId: deliverableId, after: parsed.data, ip: await ip() });
  const d = await db.deliverable.findUniqueOrThrow({ where: { id: deliverableId }, select: { title: true, projectId: true } });
  await notify(db, await projectLeadIds(db, d.projectId), { type: "deliverable.reviewed", title: `${me.name} ${approve ? "approved" : "asked for changes to"} ${d.title}`, body: parsed.data.note, link: `/portal/projects/${d.projectId}` }, me.id);
  return ok(approve ? "Approved. Thank you." : "Sent. The team will follow up.");
}

export async function reviewMilestone(milestoneId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me } = await gateVia("milestone", milestoneId, "client");
  const parsed = reviewSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const approve = parsed.data.decision === "approve";
  const done = await db.milestone.updateMany({
    where: { id: milestoneId, status: "AWAITING_APPROVAL", requiresClientApproval: true },
    data: approve
      ? { status: "APPROVED", approvedById: me.id, approvedAt: new Date(), clientNote: parsed.data.note ?? null }
      : { status: "IN_PROGRESS", clientNote: parsed.data.note ?? null },
  });
  if (done.count !== 1) return fail("This milestone isn't waiting for your approval.");
  await audit(db, { actorId: me.id, action: approve ? "milestone.approve" : "milestone.changes", entityType: "Milestone", entityId: milestoneId, after: parsed.data, ip: await ip() });
  const m = await db.milestone.findUniqueOrThrow({ where: { id: milestoneId }, select: { title: true, projectId: true } });
  await notify(db, await projectLeadIds(db, m.projectId), { type: "milestone.reviewed", title: `${me.name} ${approve ? "approved" : "asked for changes to"} ${m.title}`, body: parsed.data.note, link: `/portal/projects/${m.projectId}` }, me.id);
  return ok(approve ? "Milestone approved. Thank you." : "Sent back to the team with your notes.");
}

export async function createChangeRequest(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me } = await gate(projectId, "client");
  const parsed = changeRequestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const c = await db.changeRequest.create({ data: { ...parsed.data, projectId, requestedById: me.id } });
  await audit(db, { actorId: me.id, action: "change_request.create", entityType: "ChangeRequest", entityId: c.id, after: c, ip: await ip() });
  await notify(db, await projectLeadIds(db, projectId), { type: "change_request.created", title: `Change request: ${c.title}`, body: me.name, link: `/portal/projects/${projectId}` }, me.id);
  return ok("Request sent. You'll see the team's answer here.");
}

