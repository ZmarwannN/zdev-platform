/**
 * One-time setup: creates the owner account (ZDEV-EMP-0001 on a fresh database).
 *   OWNER_EMAIL=you@zdev.io OWNER_NAME="Your Name" OWNER_PASSWORD='…' npm run owner:create
 * Refuses to run if an owner already exists.
 *
 * With --if-missing (used by the deploy build) it never fails the build: it skips quietly
 * when the OWNER_* variables are not set or an owner already exists.
 *
 * Recovery without local tools: set OWNER_RESET=yes together with OWNER_EMAIL, OWNER_NAME and
 * OWNER_PASSWORD on the host and redeploy. The existing owner's email, name and password are
 * replaced, the account is re-activated and all its sessions are signed out. Remove OWNER_RESET
 * and OWNER_PASSWORD afterwards. (Anyone who can edit the host's variables already controls the
 * database, so this adds no new access.)
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { audit } from "../src/lib/audit";
import { checkNewPassword, hashPassword, verifyPassword } from "../src/lib/auth/password";
import { nextPublicId } from "../src/lib/ids";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const ifMissing = process.argv.includes("--if-missing");

async function main() {
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const name = process.env.OWNER_NAME?.trim();
  const password = process.env.OWNER_PASSWORD;
  // Only production deploys may reset the owner. Preview builds of every pull request run the same
  // build step (often against the same database) and must never touch the live owner's login.
  const vercelEnv = process.env.VERCEL_ENV;
  const resetAsked = process.env.OWNER_RESET?.trim().toLowerCase() === "yes";
  const reset = resetAsked && (!vercelEnv || vercelEnv === "production");
  if (resetAsked && !reset) console.log(`OWNER_RESET ignored on a ${vercelEnv} build (production deploys only).`);
  const missing = [!email && "OWNER_EMAIL", !name && "OWNER_NAME", !password && "OWNER_PASSWORD"].filter(Boolean);
  const owner = await db.user.findFirst({ where: { role: "OWNER" }, orderBy: { createdAt: "asc" } });

  if (owner && !reset) {
    if (ifMissing)
      return console.log(`Owner account exists: ${owner.publicId} (${owner.email}); skipping. To reset its login, set OWNER_RESET=yes with OWNER_* and redeploy.`);
    throw new Error("An owner account already exists.");
  }
  if (missing.length) {
    if (ifMissing && !reset) return console.log(`No owner yet; skipping owner setup (missing ${missing.join(", ")}).`);
    throw new Error(`Set ${missing.join(", ")}.`);
  }
  // Reset already applied (OWNER_RESET left on): change nothing, and above all keep the owner signed
  // in. Revoking sessions on every deploy is what signed the owner out after each update.
  if (
    owner &&
    owner.email === email &&
    owner.name === name &&
    owner.status === "ACTIVE" &&
    owner.passwordHash &&
    (await verifyPassword(owner.passwordHash, password!))
  ) {
    return console.log(
      `Owner login already matches OWNER_*: ${owner.publicId} (${email}); nothing reset. Remove OWNER_RESET and OWNER_PASSWORD from the host.`,
    );
  }
  const problem = await checkNewPassword(password!, { email: email! });
  if (problem) throw new Error(`OWNER_PASSWORD: ${problem}`);
  const passwordHash = await hashPassword(password!);

  if (owner) {
    const clash = await db.user.findFirst({ where: { email, NOT: { id: owner.id } }, select: { publicId: true } });
    if (clash) throw new Error(`OWNER_EMAIL is already used by ${clash.publicId}.`);
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: owner.id }, data: { email, name, passwordHash, status: "ACTIVE" } });
      await tx.session.deleteMany({ where: { userId: owner.id } });
      await audit(tx, {
        actorId: owner.id,
        action: "owner.reset",
        entityType: "User",
        entityId: owner.id,
        before: { email: owner.email },
        after: { email },
      });
    });
    return console.log(`Owner login reset: ${owner.publicId} (${email}). Sign in at /login, then remove OWNER_RESET and OWNER_PASSWORD.`);
  }

  const user = await db.$transaction(async (tx) => {
    const publicId = await nextPublicId(tx, "employee");
    const u = await tx.user.create({ data: { publicId, email: email!, name: name!, role: "OWNER", status: "ACTIVE", passwordHash } });
    await audit(tx, { actorId: u.id, action: "owner.created", entityType: "User", entityId: u.id, after: { publicId, email } });
    return u;
  });
  console.log(`Owner created: ${user.publicId} (${user.email}). Sign in at /login, then remove OWNER_PASSWORD.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
