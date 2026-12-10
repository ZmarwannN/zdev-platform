import { db } from "@/lib/db";
import { mediaIdFromUrl } from "@/lib/media/image";

// Public website images uploaded from the portal. URLs never change (a new upload gets a new id),
// so they can be cached forever by browsers and the CDN.
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const id = mediaIdFromUrl(`/media/${file}`);
  if (!id) return new Response("Not found", { status: 404 });
  const asset = await db.mediaAsset.findUnique({ where: { id }, select: { data: true, mimeType: true } });
  if (!asset) return new Response("Not found", { status: 404 });
  return new Response(asset.data, {
    headers: {
      "Content-Type": asset.mimeType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
