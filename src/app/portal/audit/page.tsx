import { EmptyState, PageBody, PageHeader } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { db } from "@/lib/db";

export const metadata = { title: "Audit log" };

export default async function AuditPage() {
  await requirePagePermission("audit.view");
  const entries = await db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { actor: { select: { name: true, publicId: true } } },
  });
  return (
    <PageBody>
      <PageHeader eyebrow="System" title="Audit log" description="Append-only record of sign-ins, content changes and administrative actions. Latest 200 shown." />
      <div className="mt-6">
        {entries.length ? (
          <div className="overflow-x-auto rounded-card border border-line bg-surface">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-line text-xs text-graphite">
                <tr>
                  <th className="px-5 py-3 font-medium">When</th>
                  <th className="px-5 py-3 font-medium">Who</th>
                  <th className="px-5 py-3 font-medium">Action</th>
                  <th className="px-5 py-3 font-medium">Record</th>
                  <th className="px-5 py-3 font-medium">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {entries.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap px-5 py-2.5 text-graphite">{e.createdAt.toLocaleString("en-GB")}</td>
                    <td className="px-5 py-2.5">{e.actor ? `${e.actor.name} (${e.actor.publicId})` : <span className="text-graphite">Anonymous</span>}</td>
                    <td className={`px-5 py-2.5 font-mono text-xs ${e.action.includes("failed") ? "text-signal-ink" : ""}`}>{e.action}</td>
                    <td className="px-5 py-2.5 text-graphite">{e.entityType}</td>
                    <td className="px-5 py-2.5 font-mono text-xs text-graphite">{e.ip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No entries yet" />
        )}
      </div>
    </PageBody>
  );
}
