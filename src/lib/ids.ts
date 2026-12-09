import type { PrismaClient } from "@/generated/prisma/client";

export const ID_PREFIXES = {
  employee: "EMP",
  client: "CLI",
  project: "PRJ",
  invoice: "INV",
} as const;

export type IdKind = keyof typeof ID_PREFIXES;

type Tx = Pick<PrismaClient, "$queryRaw">;

export function formatPublicId(prefix: string, value: number) {
  return `ZDEV-${prefix}-${String(value).padStart(4, "0")}`;
}

/**
 * Issues the next public ID (e.g. ZDEV-EMP-0001) for a kind.
 * One atomic UPSERT ... RETURNING, so concurrent callers never get the same
 * number, and values only increase, so IDs are never reused.
 * Call it inside the same transaction that creates the record.
 */
export async function nextPublicId(tx: Tx, kind: IdKind): Promise<string> {
  return nextIdForPrefix(tx, ID_PREFIXES[kind]);
}

/** Lower-level form, also used by tests with their own prefixes. */
export async function nextIdForPrefix(tx: Tx, prefix: string): Promise<string> {
  const rows = await tx.$queryRaw<{ lastValue: number }[]>`
    INSERT INTO "IdSequence" ("prefix", "lastValue", "updatedAt")
    VALUES (${prefix}, 1, NOW())
    ON CONFLICT ("prefix")
    DO UPDATE SET "lastValue" = "IdSequence"."lastValue" + 1, "updatedAt" = NOW()
    RETURNING "lastValue"`;
  return formatPublicId(prefix, rows[0].lastValue);
}
