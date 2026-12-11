"use server";

import { Prisma } from "@/generated/prisma/client";
import type { Role } from "@/generated/prisma/enums";
import { issuePasswordReset } from "@/lib/accounts/tokens-store";
import { generateTempPassword } from "@/lib/accounts/temp-password";
import { audit } from "@/lib/audit";
import { AuthorizationError, authorize } from "@/lib/auth/dal";
import { checkNewPassword, hashPassword } from "@/lib/auth/password";
import { isPermission, managePermissionFor, overridablePermissions, ROLE_PERMISSIONS } from "@/lib/auth/permissions";
import { revokeAllSessions } from "@/lib/auth/session-store";
import { db } from "@/lib/db";
import { appLink, resetEmail, sendEmail } from "@/lib/email";
import { type Credentials, fail, type FormState, ok as okState } from "@/lib/form-state";
import { refresh } from "next/cache";
import { nextPublicId } from "@/lib/ids";
import { requestMeta } from "@/lib/request";
import { firstError } from "@/lib/validation/content";
import {
  addClientSchema,
  addEmployeeSchema,
  organizationSchema,
  updateClientContactSchema,
  updateEmployeeSchema,
} from "@/lib/validation/people";

// Every action checks permission on the server against the target account's role.

const isUniqueError = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

/** Loads the target account and checks the caller may manage it. */
async function authorizeOver(userId: string) {
  const me = await authorize();
  const target = isUuid(userId) ? await db.user.findUnique({ where: { id: userId } }) : null;
  if (!target) throw new AuthorizationError("That account doesn't exist.");
  const needed = managePermissionFor(target.role);
  if (!needed || !me.permissions.has(needed) || target.id === me.id) throw new AuthorizationError();
  return { me, target };
}

/**
 * The temporary password for a new or reset account: the one the owner typed
 * (checked like any new password), or a generated one.
 */
async function tempPasswordFor(
  typed: string | undefined,
  person: { email: string; name: string },
): Promise<{ password: string; hash: string } | { error: string }> {
  if (!typed) {
    const password = generateTempPassword();
    return { password, hash: await hashPassword(password) };
  }
  const problem = await checkNewPassword(typed, person);
  if (problem) return { error: `Temporary password: ${problem}` };
  return { password: typed, hash: await hashPassword(typed) };
}

const credentialsFor = (u: { name: string; publicId: string; email: string }, password: string): Credentials => ({
  name: u.name,
  publicId: u.publicId,
  email: u.email,
  password,
  loginUrl: appLink("/login"),
});

const createdMessage = (publicId: string) =>
  `Account ${publicId} created. Share the sign-in details below privately. They'll choose their own password the first time they sign in.`;

/** Success result that also re-renders the current page with the new data. */
function ok(message?: string, link?: string, credentials?: Credentials): FormState {
  refresh();
  return okState(message, link, credentials);
}

// ── Employees ──

export async function addEmployee(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("employees.manage");
  const parsed = addEmployeeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { email, name, role, tempPassword, ...profile } = parsed.data;
  const { ip } = await requestMeta();
  if (await db.user.findUnique({ where: { email }, select: { id: true } })) return fail("An account with that email already exists.");
  const pw = await tempPasswordFor(tempPassword, { email, name });
  if ("error" in pw) return fail(pw.error);

  let created: { id: string; publicId: string };
  try {
    created = await db.$transaction(async (tx) => {
      const publicId = await nextPublicId(tx, "employee");
      const user = await tx.user.create({
        data: {
          publicId,
          email,
          name,
          role,
          status: "ACTIVE",
          passwordHash: pw.hash,
          mustChangePassword: true,
          employeeProfile: {
            create: { ...profile, startDate: profile.startDate ? new Date(profile.startDate) : null },
          },
        },
      });
      await audit(tx, {
        actorId: me.id,
        action: "employee.create",
        entityType: "User",
        entityId: user.id,
        after: { publicId, email, role, tempPassword: tempPassword ? "typed" : "generated" },
        ip,
      });
      return { id: user.id, publicId };
    });
  } catch (e) {
    if (isUniqueError(e)) return fail("An account with that email already exists.");
    throw e;
  }
  return ok(createdMessage(created.publicId), undefined, credentialsFor({ name, email, publicId: created.publicId }, pw.password));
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

export async function addClient(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize();
  if (!me.permissions.has("clients.manage") && !me.permissions.has("clients.create")) throw new AuthorizationError();
  const parsed = addClientSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const d = parsed.data;
  const { ip } = await requestMeta();

  if (d.organizationId) {
    const org = await db.clientOrganization.findUnique({ where: { id: d.organizationId } });
    if (!org || org.archivedAt) return fail("That company doesn't exist.");
  }
  if (await db.user.findUnique({ where: { email: d.email }, select: { id: true } })) return fail("An account with that email already exists.");
  const pw = await tempPasswordFor(d.tempPassword, { email: d.email, name: d.name });
  if ("error" in pw) return fail(pw.error);

  let created: { id: string; publicId: string };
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
          status: "ACTIVE",
          passwordHash: pw.hash,
          mustChangePassword: true,
          clientContact: { create: { organizationId, jobTitle: d.jobTitle ?? null, isPrimary: d.isPrimary } },
        },
      });
      await audit(tx, {
        actorId: me.id,
        action: "client.create",
        entityType: "User",
        entityId: user.id,
        after: { publicId, email: d.email, organizationId, newOrganization: !d.organizationId, tempPassword: d.tempPassword ? "typed" : "generated" },
        ip,
      });
      return { id: user.id, publicId };
    });
  } catch (e) {
    if (isUniqueError(e)) return fail("An account with that email already exists.");
    throw e;
  }
  return ok(createdMessage(created.publicId), undefined, credentialsFor({ name: d.name, email: d.email, publicId: created.publicId }, pw.password));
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

/**
 * Gives the account a new temporary password (for someone who never set one up,
 * or who is locked out). Signs them out everywhere and cancels open links.
 */
export async function setTemporaryPassword(userId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { me, target } = await authorizeOver(userId);
  if (target.status === "DEACTIVATED") return fail("Reactivate the account first.");
  const typed = String(formData.get("tempPassword") ?? "").trim() || undefined;
  const pw = await tempPasswordFor(typed, target);
  if ("error" in pw) return fail(pw.error);
  const now = new Date();
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash: pw.hash, mustChangePassword: true, status: "ACTIVE" } });
    await revokeAllSessions(tx, userId);
    await tx.invitation.updateMany({ where: { userId, acceptedAt: null, revokedAt: null }, data: { revokedAt: now } });
    await tx.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } });
    await audit(tx, {
      actorId: me.id,
      action: "auth.temp_password_set",
      entityType: "User",
      entityId: userId,
      before: { status: target.status },
      after: { tempPassword: typed ? "typed" : "generated" },
      ip: (await requestMeta()).ip,
    });
  });
  return ok(
    "Temporary password set. They've been signed out everywhere and will choose their own password at their next sign-in.",
    undefined,
    credentialsFor(target, pw.password),
  );
}

export async function createResetLink(userId: string): Promise<FormState> {
  const { me, target } = await authorizeOver(userId);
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
  // An account that never set a password goes back to "invited" and needs a temporary password.
  const status = target.passwordHash ? "ACTIVE" : "INVITED";
  await db.user.update({ where: { id: userId }, data: { status } });
  await audit(db, { actorId: me.id, action: "account.reactivate", entityType: "User", entityId: userId, after: { status }, ip });
  return ok(status === "ACTIVE" ? "Account reactivated." : "Account restored. Set a temporary password so they can sign in.");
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
