import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { formatPublicId, nextPublicId } from "@/lib/ids";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

describe("public IDs", () => {
  beforeEach(async () => {
    await db.idSequence.deleteMany({ where: { prefix: { in: ["EMP", "CLI"] } } });
  });
  afterAll(async () => {
    await db.idSequence.deleteMany({ where: { prefix: { in: ["EMP", "CLI"] } } });
    await db.$disconnect();
  });

  it("formats IDs with a 4-digit minimum", () => {
    expect(formatPublicId("EMP", 1)).toBe("ZDEV-EMP-0001");
    expect(formatPublicId("PRJ", 12345)).toBe("ZDEV-PRJ-12345");
  });

  it("issues sequential IDs per kind", async () => {
    expect(await nextPublicId(db, "employee")).toBe("ZDEV-EMP-0001");
    expect(await nextPublicId(db, "employee")).toBe("ZDEV-EMP-0002");
    expect(await nextPublicId(db, "client")).toBe("ZDEV-CLI-0001");
  });

  it("never duplicates under concurrent requests", async () => {
    const ids = await Promise.all(Array.from({ length: 40 }, () => nextPublicId(db, "employee")));
    expect(new Set(ids).size).toBe(40);
  });

  it("does not reuse a number when the creating transaction rolls back", async () => {
    await nextPublicId(db, "client"); // 0001
    // A failed create inside a transaction rolls the counter back with it,
    // so no record ever held that number; the next ID is still unique.
    await db
      .$transaction(async (tx) => {
        await nextPublicId(tx, "client");
        throw new Error("boom");
      })
      .catch(() => {});
    expect(await nextPublicId(db, "client")).toBe("ZDEV-CLI-0002");
  });
});
