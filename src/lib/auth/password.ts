import { createHash } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";

// OWASP-recommended Argon2id parameters (19 MiB, 2 iterations).
const OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 };

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;

export function hashPassword(password: string) {
  return hash(password, OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string) {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

// Used when no account matches, so a failed sign-in takes the same time either way.
let dummyHash: Promise<string> | undefined;
export async function burnVerifyTime(password: string) {
  dummyHash ??= hashPassword("zdev-timing-equaliser-password");
  await verifyPassword(await dummyHash, password);
}

/**
 * Checks the password against Have I Been Pwned using k-anonymity: only the
 * first 5 characters of its SHA-1 hash leave the server. Fails open on network
 * errors so an outage never blocks sign-up. Disabled with HIBP_CHECK=off.
 */
export async function isPasswordBreached(password: string): Promise<boolean> {
  if (process.env.HIBP_CHECK === "off") return false;
  const sha1 = createHash("sha1").update(password).digest("hex").toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);
  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return false;
    const body = await res.text();
    return body.split("\n").some((line) => {
      const [s, count] = line.trim().split(":");
      return s === suffix && Number(count) > 0;
    });
  } catch {
    return false;
  }
}

/** Returns an error message, or null when the password is acceptable. */
export async function checkNewPassword(password: string, context: { email?: string; name?: string } = {}) {
  if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (password.length > MAX_PASSWORD_LENGTH) return `Use at most ${MAX_PASSWORD_LENGTH} characters.`;
  const lower = password.toLowerCase();
  const local = context.email?.split("@")[0]?.toLowerCase();
  if (local && local.length >= 4 && lower.includes(local)) return "Don't include your email address in the password.";
  if (await isPasswordBreached(password))
    return "This password has appeared in a known data breach. Please choose a different one.";
  return null;
}
