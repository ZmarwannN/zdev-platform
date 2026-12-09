// Health check for the host. Deliberately doesn't touch the database, so checks
// don't keep the (free, auto-suspending) Neon database awake.
export function GET() {
  return Response.json({ ok: true });
}
