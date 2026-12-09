"use server";

import { Prisma } from "@/generated/prisma/client";
import type { Role } from "@/generated/prisma/enums";
import { INVITE_TTL_MS, issueInvitation, issuePasswordReset } from "@/lib/accounts/tokens-store";
import { audit } from "@/lib/audit";
import { AuthorizationError, authorize } from "@/lib/auth/dal";
import { isPermission, managePermissionFor, overridablePermissions, ROLE_PERMISSIONS } from "@/lib/auth/permissions";
import { revokeAllSessions } from "@/lib/auth/session-store";
import { db } from "@/lib/db";
import { appLink, inviteEmail, resetEmail, sendEmail } from "@/lib/email";
import { fail, type FormState, ok as okState } from "@/lib/form-state";
import { refresh } from "next/cache";
import { nextPublicId } from "@/lib/ids";
import { requestMeta } from "@/lib/request";
import { firstError } from "@/lib/validation/content";
import {
  inviteClientSchema,
  inviteEmployeeSchema,
  organizationSchema,
  updateClientContactSchema,
  updateEmployeeSchema,
} from "@/lib/validation/people";

// Every action checks permission on the server against the target account's role.

const isUniqueError = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);
const INVITE_DAYS = INVITE_TTL_MS / 86_400_000;

/** Loads the target account and checks the caller may manage it. */
async function authorizeOver(userId: string) {
  const me = await authorize();
  const target = isUuid(userId) ? await db.user.findUnique({ where: { id: userId } }) : null;
  if (!target) throw new AuthorizationError("That account doesn't exist.");
  const needed = managePermissionFor(target.role);
  if (!needed || !me.permissions.has(needed) || target.id === me.id) throw new AuthorizationError();
  return { me, target };
}

async function deliverInvite(user: { name: string; email: string; publicId: string }, token: string) {
  const link = appLink(`/invite/${token}`);
  const { delivered } = await sendEmail({ to: user.email, ...inviteEmail(user.name, user.publicId, link, INVITE_DAYS) });
  return { link, delivered };
}

const inviteMessage = (publicId: string, delivered: boolean) =>
  delivered
    ? `Invitation emailed. Their ID is ${publicId}. You can also share the link below.`
    : `Account ${publicId} created. Email isn't set up yet, so send them this link yourself.`;


/** Success result that also re-renders the current page with the new data. */
function ok(message?: string, link?: string): FormState {
  refresh();
  return okState(message, link);
}

// ── Employees ──

export async function inviteEmployee(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("employees.manage");
  const parsed = inviteEmployeeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { email, name, role, ...profile } = parsed.data;
  const { ip } = await requestMeta();

  let created: { id: string; publicId: string; token: string };
  try {
    created = await db.$transaction(async (tx) => {
      const publicId = await nextPublicId(tx, "employee");
      const user = await tx.user.create({
        data: {
          publicId,
          email,
          name,
          role,
          status: "INVITED",
          employeeProfile: {
            create: { ...profile, startDate: profile.startDate ? new Date(profile.startDate) : null },
          },
        },
      });
      const { token } = await issueInvitation(tx, user, me.id);
      await audit(tx, { actorId: me.id, action: "employee.invite", entityType: "User", entityId: user.id, after: { publicId, email, role }, ip });
      return { id: user.id, publicId, token };
    });
  } catch (e) {
    if (isUniqueError(e)) return fail("An account with that email already exists.");
    throw e;
  }
  const { link, delivered } = await deliverInvite({ name, email, publicId: created.publicId }, created.token);
  return ok(inviteMessage(created.publicId, delivered), link);
}

export async function updateEmployee(userId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me, target } = await authorizeOver(userId);
  if (target.role === "CLIENT") throw new AuthorizationError();
  const parsed = updateEmployeeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { name, role, ...p } = parsed.data;
  const profile = {
    title: p.title ?? null,
    department: p.department ?? null,
    skills: p.skills,
    phone: p.phone ?? null,
    startDate: p.startDate ? new Date(p.startDate) : null,
    hourlyRate: p.hourlyRate ?? null,
  };
  const before = await db.user.findUnique({ where: { id: userId }, include: { employeeProfile: true } });
  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { name, role, employeeProfile: { upsert: { create: profile, update: profile } } },
    });
    await tx.invitation.updateMany({ where: { userId, acceptedAt: null, revokedAt: null }, data: { role } });
    await audit(tx, {
      actorId: me.id,
      action: role !== target.role ? "employee.update_role" : "employee.update",
      entityType: "User",
      entityId: userId,
      before,
      after: { name, role, ...profile },
      ip: (await requestMeta()).ip,
    });
  });
  return ok("Saved.");
}

// ── Clients ──

export async function inviteClient(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize();
  if (!me.permissions.has("clients.manage") && !me.permissions.has("clients.create")) throw new AuthorizationError();
  const parsed = inviteClientSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const d = parsed.data;
  const { ip } = await requestMeta();

  if (d.organizationId) {
    const org = await db.clientOrganization.findUnique({ where: { id: d.organizationId } });
    if (!org || org.archivedAt) return fail("That company doesn't exist.");
  }

  let created: { id: string; publicId: string; token: string };
  try {
    created = await db.$transaction(async (tx) => {
      const organizationId =
        d.organizationId ??
        (await tx.clientOrganization.create({ data: { companyName: d.companyName!, industry: d.industry ?? null } })).id;
      const publicId = await nextPublicId(tx, "client");
      if (d.isPrimary) await tx.clientContact.updateMany({ where: { organizationId }, data: { isPrimary: false } });
      const user = await tx.user.create({
        data: {
          publicId,
          email: d.email,
          name: d.name,
          role: "CLIENT",
          status: "INVITED",
          clientContact: { create: { organizationId, jobTitle: d.jobTitle ?? null, isPrimary: d.isPrimary } },
        },
      });
      const { token } = await issueInvitation(tx, user, me.id);
      await audit(tx, {
        actorId: me.id,
        action: "client.invite",
        entityType: "User",
        entityId: user.id,
        after: { publicId, email: d.email, organizationId, newOrganization: !d.organizationId },
        ip,
      });
      return { id: user.id, publicId, token };
    });
  } catch (e) {
    if (isUniqueError(e)) return fail("An account with that email already exists.");
    throw e;
  }
  const { link, delivered } = await deliverInvite({ name: d.name, email: d.email, publicId: created.publicId }, created.token);
  return ok(inviteMessage(created.publicId, delivered), link);
}

export async function updateClientContact(userId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me, target } = await authorizeOver(userId);
  if (target.role !== "CLIENT") throw new AuthorizationError();
  const parsed = updateClientContactSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { name, jobTitle, isPrimary } = parsed.data;
  const contact = await db.clientContact.findUniqueOrThrow({ where: { userId } });
  await db.$transaction(async (tx) => {
    if (isPrimary)
      await tx.clientContact.updateMany({ where: { organizationId: contact.organizationId, NOT: { userId } }, data: { isPrimary: false } });
    await tx.user.update({ where: { id: userId }, data: { name } });
    await tx.clientContact.update({ where: { userId }, data: { jobTitle: jobTitle ?? null, isPrimary } });
    await audit(tx, {
      actorId: me.id,
      action: "client.update",
      entityType: "User",
      entityId: userId,
      before: { name: target.name, jobTitle: contact.jobTitle, isPrimary: contact.isPrimary },
      after: { name, jobTitle: jobTitle ?? null, isPrimary },
      ip: (await requestMeta()).ip,
    });
  });
  return ok("Saved.");
}

export async function updateOrganization(orgId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("clients.manage");
  if (!isUuid(orgId)) return fail("That company doesn't exist.");
  const parsed = organizationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const data = {
    companyName: parsed.data.companyName,
    industry: parsed.data.industry ?? null,
    billingAddress: parsed.data.billingAddress ?? null,
    taxId: parsed.data.taxId ?? null,
  };
  const before = await db.clientOrganization.findUnique({ where: { id: orgId } });
  if (!before) return fail("That company doesn't exist.");
  await db.clientOrganization.update({ where: { id: orgId }, data });
  await audit(db, { actorId: me.id, action: "organization.update", entityType: "ClientOrganization", entityId: orgId, before, after: data, ip: (await requestMeta()).ip });
  return ok("Company details saved.");
}

// ── Account lifecycle (employees and clients) ──

export async function resendInvitation(userId: string): Promise<FormState> {
  const { me, target } = await authorizeOver(userId);
  if (target.isAi) return fail("The AI teammate doesn't sign in.");
  if (target.status !== "INVITED") return fail("This account has already been set up.");
  const { token } = await db.$transaction(async (tx) => {
    const issued = await issueInvitation(tx, target, me.id);
    await audit(tx, { actorId: me.id, action: "invite.resend", entityType: "User", entityId: userId, ip: (await requestMeta()).ip });
    return issued;
  });
  const { link, delivered } = await deliverInvite(target, token);
  return ok(delivered ? "New invitation emailed. Earlier links no longer work." : "New link created. Earlier links no longer work.", link);
}

export async function createResetLink(userId: string): Promise<FormState> {
  const { me, target } = await authorizeOver(userId);
  if (target.isAi) return fail("The AI teammate doesn't sign in.");
  if (target.status !== "ACTIVE") return fail("Only active accounts can reset their password.");
  const { token } = await issuePasswordReset(db, userId);
  await audit(db, { actorId: me.id, action: "auth.reset_link_created", entityType: "User", entityId: userId, ip: (await requestMeta()).ip });
  const link = appLink(`/reset-password/${token}`);
  const { delivered } = await sendEmail({ to: target.email, ...resetEmail(target.name, link) });
  return ok(delivered ? "Reset link emailed. It expires in 1 hour." : "Reset link created. It expires in 1 hour.", link);
}

export async function setAccountActive(userId: string, active: boolean, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me, target } = await authorizeOver(userId);
  const { ip } = await requestMeta();
  if (!active) {
    if (formData.get("confirm") !== "on") return fail("Tick the box to confirm.");
    if (target.status === "DEACTIVATED") return ok("Already deactivated.");
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { status: "DEACTIVATED" } });
      await revokeAllSessions(tx, userId);
      await tx.invitation.updateMany({ where: { userId, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } });
      await audit(tx, { actorId: me.id, action: "account.deactivate", entityType: "User", entityId: userId, before: { status: target.status }, ip });
    });
    return ok("Account deactivated and signed out everywhere. Its ID stays reserved.");
  }
  if (target.status !== "DEACTIVATED") return ok("This account is already enabled.");
  // An account that never set a password goes back to "invited" and needs a new link.
  const status = target.passwordHash ? "ACTIVE" : "INVITED";
  await db.user.update({ where: { id: userId }, data: { status } });
  await audit(db, { actorId: me.id, action: "account.reactivate", entityType: "User", entityId: userId, after: { status }, ip });
  return ok(status === "ACTIVE" ? "Account reactivated." : "Account restored as invited. Send a new invitation link.");
}

// ── Permission overrides ──

export async function savePermissionOverrides(userId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("permissions.manage");
  const target = isUuid(userId) ? await db.user.findUnique({ where: { id: userId }, include: { permissionOverrides: true } }) : null;
  if (!target || target.id === me.id) throw new AuthorizationError();
  const allowed = overridablePermissions(target.role);
  if (!allowed.length) return fail("This account's permissions can't be customised.");

  const next: { permission: string; granted: boolean }[] = [];
  for (const p of allowed) {
    const v = formData.get(`perm:${p}`);
    const isDefault = ROLE_PERMISSIONS[target.role].has(p);
    // Only store real exceptions to the role defaults.
    if (v === "grant" && !isDefault) next.push({ permission: p, granted: true });
    if (v === "revoke" && isDefault) next.push({ permission: p, granted: false });
  }
  for (const [k] of formData) {
    if (k.startsWith("perm:") && !isPermission(k.slice(5))) return fail("Unknown permission.");
  }

  const before = target.permissionOverrides.map(({ permission, granted }) => ({ permission, granted }));
  await db.$transaction(async (tx) => {
    await tx.permissionOverride.deleteMany({ where: { userId } });
    if (next.length) await tx.permissionOverride.createMany({ data: next.map((o) => ({ ...o, userId })) });
    await audit(tx, { actorId: me.id, action: "permissions.update", entityType: "User", entityId: userId, before, after: next, ip: (await requestMeta()).ip });
  });
  return ok(next.length ? `Saved ${next.length} exception${next.length === 1 ? "" : "s"} to the ${roleWord(target.role)} defaults.` : "Saved. This account uses the role defaults.");
}

const roleWord = (r: Role) => (r === "PROJECT_MANAGER" ? "project manager" : r.toLowerCase());

/**
 * Adds Claude to the team as the AI teammate (owner only). It gets a ZDEV-EMP ID and can be
 * added to projects and assigned tasks, but it has no password and can never sign in.
 */
export async function createAiTeammate(): Promise<FormState> {
  const me = await authorize("employees.manage");
  const existing = await db.user.findFirst({ where: { isAi: true }, select: { publicId: true } });
  if (existing) return fail(`Claude is already on the team as ${existing.publicId}.`);
  const { ip } = await requestMeta();
  const user = await db.$transaction(async (tx) => {
    const publicId = await nextPublicId(tx, "employee");
    const u = await tx.user.create({
      data: {
        publicId,
        email: `claude-ai-teammate@zdev.invalid`,
        name: "Claude (AI)",
        role: "DEVELOPER",
        status: "ACTIVE",
        isAi: true,
        employeeProfile: { create: { title: "AI teammate", department: "Engineering", skills: ["Planning", "Code", "Specs", "Copywriting", "Reviews"] } },
      },
    });
    await audit(tx, { actorId: me.id, action: "ai.teammate_created", entityType: "User", entityId: u.id, after: { publicId }, ip });
    return u;
  });
  return ok(`Claude joined the team as ${user.publicId}. Add it to a project, then assign it tasks.`);
}
