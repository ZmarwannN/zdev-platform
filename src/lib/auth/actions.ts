"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { requestMeta } from "@/lib/request";
import { clearSessionCookie, readSessionToken, setSessionCookie } from "./cookies";
import { authorize, CHOOSE_PASSWORD_PATH } from "./dal";
import { burnVerifyTime, checkNewPassword, hashPassword, verifyPassword } from "./password";
import { createSession, revokeAllSessions, revokeSession, validateSession } from "./session-store";

import type { FormState } from "@/lib/form-state";
export type { FormState };

const loginSchema = z.object({
  identifier: z.string().trim().min(3).max(200),
  password: z.string().min(1).max(256),
  next: z.string().optional(),
});

const GENERIC = "That ID or email and password don't match an active account.";
const FIFTEEN_MIN = 15 * 60 * 1000;

function safeNext(next?: string) {
  return next && next.startsWith("/portal") && !next.startsWith("//") ? next : "/portal";
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Enter your ID or email and your password." };
  const { identifier, password, next } = parsed.data;
  const { ip, userAgent } = await requestMeta();

  const key = identifier.toLowerCase();
  if (!rateLimit(`login:ip:${ip}`, 30, FIFTEEN_MIN).ok || !rateLimit(`login:id:${key}`, 6, FIFTEEN_MIN).ok) {
    return { status: "error", message: "Too many sign-in attempts. Wait 15 minutes and try again." };
  }

  // Sign in with an email address or a ZDEV public ID.
  const user = await db.user.findFirst({
    where: identifier.includes("@") ? { email: key } : { publicId: identifier.toUpperCase() },
  });

  if (!user || !user.passwordHash) {
    await burnVerifyTime(password);
    await audit(db, { action: "auth.login_failed", entityType: "User", after: { identifier: key }, ip });
    return { status: "error", message: GENERIC };
  }
  const ok = await verifyPassword(user.passwordHash, password);
  if (!ok || user.status !== "ACTIVE") {
    await audit(db, {
      action: "auth.login_failed",
      entityType: "User",
      entityId: user.id,
      after: { reason: ok ? "inactive" : "password" },
      ip,
    });
    return { status: "error", message: GENERIC };
  }

  const { token, cookieExpiresAt } = await createSession(db, user.id, { ip, userAgent });
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await audit(db, { actorId: user.id, action: "auth.login", entityType: "User", entityId: user.id, ip });
  await setSessionCookie(token, cookieExpiresAt);
  // First sign-in with a temporary password from the owner: choose their own first.
  redirect(user.mustChangePassword ? CHOOSE_PASSWORD_PATH : safeNext(next));
}

export async function logout() {
  const token = await readSessionToken();
  if (token) {
    const s = await validateSession(db, token);
    if (s) {
      await revokeSession(db, s.user.sessionId);
      await audit(db, { actorId: s.user.id, action: "auth.logout", entityType: "User", entityId: s.user.id });
    }
  }
  await clearSessionCookie();
  redirect("/login");
}

const changePasswordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password."),
    password: z.string(),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "The new passwords don't match.", path: ["confirm"] });

export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize();
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message };
  const { ip } = await requestMeta();
  if (!rateLimit(`pwchange:${me.id}`, 5, FIFTEEN_MIN).ok)
    return { status: "error", message: "Too many attempts. Try again in 15 minutes." };

  const user = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  if (!user.passwordHash || !(await verifyPassword(user.passwordHash, parsed.data.current))) {
    return { status: "error", message: "Your current password is incorrect." };
  }
  const problem = await checkNewPassword(parsed.data.password, { email: user.email });
  if (problem) return { status: "error", message: problem };

  await db.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(parsed.data.password) } });
  await revokeAllSessions(db, me.id, me.sessionId);
  await audit(db, { actorId: me.id, action: "auth.password_changed", entityType: "User", entityId: me.id, ip });
  return { status: "success", message: "Password changed. You've been signed out on your other devices." };
}

export async function signOutEverywhere() {
  const me = await authorize();
  await revokeAllSessions(db, me.id);
  await audit(db, { actorId: me.id, action: "auth.logout_all", entityType: "User", entityId: me.id });
  await clearSessionCookie();
  redirect("/login");
}
