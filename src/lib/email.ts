import "server-only";

// Transactional email. Sends through Resend when RESEND_API_KEY and EMAIL_FROM
// are set; otherwise nothing is sent and callers show the link to the owner
// instead. Links are never written to logs in production.

export type Email = { to: string; subject: string; text: string };

export function emailConfigured() {
  return !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export async function sendEmail(mail: Email): Promise<{ delivered: boolean }> {
  if (!emailConfigured()) {
    if (process.env.NODE_ENV !== "production") console.info(`[email:dev] to=${mail.to} subject="${mail.subject}"\n${mail.text}`);
    return { delivered: false };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [mail.to], subject: mail.subject, text: mail.text }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error(`[email] Resend responded ${res.status}`);
    return { delivered: res.ok };
  } catch (e) {
    console.error("[email] send failed", e instanceof Error ? e.message : e);
    return { delivered: false };
  }
}

/**
 * Absolute link for emails. Built from configuration, never from the request's
 * Host header, so a forged Host can't redirect reset links to another site.
 */
export function appLink(path: string) {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return new URL(path, base).toString();
}

export const inviteEmail = (name: string, publicId: string, link: string, days: number): Omit<Email, "to"> => ({
  subject: "Your Z.Dev account is ready",
  text: `Hi ${name},

You've been invited to the Z.Dev platform. Your Z.Dev ID is ${publicId}.

Set your password here (the link works once and expires in ${days} days):
${link}

You can then sign in with your email or your Z.Dev ID.

If you weren't expecting this, you can ignore this email.`,
});

export const resetEmail = (name: string, link: string): Omit<Email, "to"> => ({
  subject: "Reset your Z.Dev password",
  text: `Hi ${name},

Someone asked to reset the password for your Z.Dev account. If it was you, choose a new password here (the link works once and expires in 1 hour):
${link}

If you didn't ask for this, ignore this email. Your password stays the same.`,
});
