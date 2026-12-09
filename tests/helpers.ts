import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import type { Role } from "@/generated/prisma/enums";

export const testDb = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

let n = 0;
export async function makeUser(role: Role, status: "ACTIVE" | "INVITED" | "DEACTIVATED" = "ACTIVE") {
  n += 1;
  const tag = `${Date.now()}-${n}-${Math.random().toString(36).slice(2, 7)}`;
  return testDb.user.create({
    data: { publicId: `TEST-${tag}`, email: `test-${tag}@example.test`, name: `Test ${role}`, role, status },
  });
}

export async function cleanupTestUsers() {
  await testDb.user.deleteMany({ where: { publicId: { startsWith: "TEST-" } } });
}
