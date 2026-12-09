/**
 * One-time setup: creates the owner account (ZDEV-EMP-0001 on a fresh database).
 *   OWNER_EMAIL=you@zdev.io OWNER_NAME="Your Name" OWNER_PASSWORD='…' npm run owner:create
 * Refuses to run if an owner already exists.
 *
 * With --if-missing (used by the deploy build) it never fails the build: it skips quietly
 * when the OWNER_* variables are not set or an owner already exists.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { audit } from "../src/lib/audit";
import { checkNewPassword, hashPassword } from "../src/lib/auth/password";
import { nextPublicId } from "../src/lib/ids";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const ifMissing = process.argv.includes("--if-missing");

async function main() {
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const name = process.env.OWNER_NAME?.trim();
  const password = process.env.OWNER_PASSWORD;
  const owner = await db.user.findFirst({ where: { role: "OWNER" } });
  if (ifMissing && owner) return console.log("Owner account already exists; skipping. You can remove OWNER_PASSWORD now.");
  if (ifMissing && (!email || !name || !password)) return console.log("No OWNER_* variables set; skipping owner setup.");
  if (!email || !name || !password) throw new Error("Set OWNER_EMAIL, OWNER_NAME and OWNER_PASSWORD.");
  if (owner) throw new Error("An owner account already exists.");
  const problem = await checkNewPassword(password, { email });
  if (problem) throw new Error(problem);
  const passwordHash = await hashPassword(password);

  const user = await db.$transaction(async (tx) => {
    const publicId = await nextPublicId(tx, "employee");
    const u = await tx.user.create({ data: { publicId, email, name, role: "OWNER", status: "ACTIVE", passwordHash } });
    await audit(tx, { actorId: u.id, action: "owner.created", entityType: "User", entityId: u.id, after: { publicId, email } });
    return u;
  });
  console.log(`Owner created: ${user.publicId} (${user.email}). Sign in at /login.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
