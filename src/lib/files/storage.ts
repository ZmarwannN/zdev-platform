import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import type { Visibility } from "@/generated/prisma/enums";
import { safeFileName } from "./policy";

// Storage driver: "db" keeps bytes in Postgres (FileBlob). The File row stays
// the same if the bytes move to object storage later; only storageKey changes.

type Tx = Pick<PrismaClient, "file" | "fileBlob">;

export async function storeFile(
  tx: Tx,
  input: { file: File; uploadedById: string; projectId: string | null; visibility: Visibility },
) {
  const bytes = new Uint8Array(await input.file.arrayBuffer());
  const id = crypto.randomUUID();
  const row = await tx.file.create({
    data: {
      id,
      storageKey: `db:${id}`,
      name: safeFileName(input.file.name),
      mimeType: input.file.type || "application/octet-stream",
      size: bytes.byteLength,
      uploadedById: input.uploadedById,
      projectId: input.projectId,
      visibility: input.visibility,
    },
  });
  await tx.fileBlob.create({ data: { fileId: id, data: bytes } });
  return row;
}

export async function readFileBytes(db: Pick<PrismaClient, "fileBlob">, fileId: string) {
  const blob = await db.fileBlob.findUnique({ where: { fileId } });
  return blob?.data ?? null;
}
