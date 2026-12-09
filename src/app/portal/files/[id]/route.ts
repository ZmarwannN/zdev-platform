import { getCurrentUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { readFileBytes } from "@/lib/files/storage";
import { loadProjectAccess } from "@/lib/projects/load";

// Permission-checked download. Files are always sent as attachments with a
// generic type and a sandbox CSP, so an uploaded HTML or SVG can never run in
// the portal's origin.

const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in required", { status: 401, headers: { "Cache-Control": "no-store" } });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound();
  const file = await db.file.findUnique({ where: { id } });
  if (!file?.projectId) return notFound();
  const loaded = await loadProjectAccess(user, file.projectId);
  if (!loaded) return notFound();
  if (loaded.access.asClient && file.visibility !== "CLIENT") return notFound();
  const bytes = await readFileBytes(db, file.id);
  if (!bytes) return notFound();
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": `attachment; filename="${file.name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox; default-src 'none'",
    },
  });
}
