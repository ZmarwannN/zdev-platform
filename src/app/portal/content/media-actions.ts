"use server";

import { audit } from "@/lib/audit";
import { authorize } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { imageSize, MAX_IMAGE_BYTES, mediaUrl, sniffImage } from "@/lib/media/image";
import { requestMeta } from "@/lib/request";

export type UploadResult = { ok: true; url: string; width: number | null; height: number | null } | { ok: false; error: string };

/** Stores one website image (drag-and-drop uploader) and returns its public URL. */
export async function uploadMediaImage(formData: FormData): Promise<UploadResult> {
  const me = await authorize("content.manage");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose an image to upload." };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "Images can be up to 4 MB." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return { ok: false, error: "Use a PNG, JPG, WebP or GIF image." };
  const size = imageSize(bytes, kind);

  const asset = await db.mediaAsset.create({
    data: { mimeType: kind.mime, size: bytes.byteLength, width: size?.width ?? null, height: size?.height ?? null, data: bytes, uploadedById: me.id },
    select: { id: true },
  });
  const { ip } = await requestMeta();
  await audit(db, { actorId: me.id, action: "media.upload", entityType: "MediaAsset", entityId: asset.id, after: { mimeType: kind.mime, size: bytes.byteLength }, ip });
  return { ok: true, url: mediaUrl(asset.id, kind.ext), width: size?.width ?? null, height: size?.height ?? null };
}
