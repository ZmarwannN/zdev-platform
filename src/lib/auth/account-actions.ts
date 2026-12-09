"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { acceptInvitation, completePasswordReset, findInvitation, findPasswordReset, issuePasswordReset } from "@/lib/accounts/tokens-store";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { appLink, resetEmail, sendEmail } from "@/lib/email";
import { fail, type FormState, ok } from "@/lib/form-state";
import { rateLimit } from "@/lib/rate-limit";
import { requestMeta } from "@/lib/request";
import { forgotPasswordSchema, newPasswordSchema } from "@/lib/validation/people";
import { setSessionCookie } from "./cookies";
import { checkNewPassword } from "./password";
import { createSession } from "./session-store";

const FIFTEEN_MIN = 15 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

const LINK_PROBLEM = {
  invalid: "This link isn't valid any more. Ask your Z.Dev contact for a new one.",
  expired: "This link has expired. Ask your Z.Dev contact for a new one.",
  used: "This invitation has already been used. Sign in instead.",
} as const;

/** Invited person sets their first password, then is signed in. */
export async function acceptInvite(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { ip, userAgent } = await requestMeta();
  if (!rateLimit(`invite:ip:${ip}`, 20, FIFTEEN_MIN).ok) return fail("Too many attempts. Wait 15 minutes and try again.");

  const found = await findInvitation(db, parsed.data.token);
  if (!found.ok) return fail(LINK_PROBLEM[found.reason]);
  const problem = await checkNewPassword(parsed.data.password, { email: found.user.email, name: found.user.name });
  if (problem) return fail(problem);

  const result = await acceptInvitation(db, parsed.data.token, parsed.data.password, ip);
  if (!result.ok) return fail(LINK_PROBLEM[result.reason]);

  const { token, cookieExpiresAt } = await createSession(db, result.user.id, { ip, userAgent });
  await db.user.update({ where: { id: result.user.id }, data: { lastLoginAt: new Date() } });
  await setSessionCookie(token, cookieExpiresAt);
  redirect("/portal?welcome=1");
}

/**
 * Self-service reset request. Always gives the same answer, and does the
 * lookup and email after the response, so it reveals nothing about which
 * emails have accounts.
 */
export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Enter a valid email address.");
  const { email } = parsed.data;
  const { ip } = await requestMeta();
  const answer = ok("If an active account uses that email, we've sent a reset link. It expires in 1 hour.");
  if (!rateLimit(`reset:ip:${ip}`, 10, HOUR).ok) return fail("Too many requests. Try again later.");
  if (!rateLimit(`reset:email:${email}`, 3, HOUR).ok) return answer;

  after(async () => {
    const user = await db.user.findUnique({ where: { email } });
    await audit(db, { action: "auth.reset_requested", entityType: "User", entityId: user?.id ?? null, after: { matched: !!user }, ip });
    if (!user || user.status !== "ACTIVE" || !user.passwordHash || user.isAi) return;
    const { token } = await issuePasswordReset(db, user.id);
    await sendEmail({ to: user.email, ...resetEmail(user.name, appLink(`/reset-password/${token}`)) });
  });
  return answer;
}

/** Sets a new password from a reset link. Signs out every existing session. */
export async function resetPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { ip } = await requestMeta();
  if (!rateLimit(`resetpw:ip:${ip}`, 20, FIFTEEN_MIN).ok) return fail("Too many attempts. Wait 15 minutes and try again.");

  const found = await findPasswordReset(db, parsed.data.token);
  if (!found.ok) return fail(found.reason === "expired" ? "This reset link has expired. Request a new one." : "This reset link isn't valid any more. Request a new one.");
  const problem = await checkNewPassword(parsed.data.password, { email: found.user.email, name: found.user.name });
  if (problem) return fail(problem);

  const result = await completePasswordReset(db, parsed.data.token, parsed.data.password, ip);
  if (!result.ok) return fail("This reset link isn't valid any more. Request a new one.");
  redirect("/login?reset=1");
}
