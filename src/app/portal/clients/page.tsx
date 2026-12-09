import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState, PageBody, PageHeader } from "@/components/portal/page";
import { ButtonLink } from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { StatusBadge } from "../people/account-panels";

export const metadata = { title: "Clients" };

export default async function ClientsPage() {
  const me = await requireUser();
  const canManage = me.permissions.has("clients.manage");
  if (!canManage && !me.permissions.has("clients.create")) notFound();
  const orgs = await db.clientOrganization.findMany({
    where: { archivedAt: null },
    orderBy: { companyName: "asc" },
    include: {
      contacts: {
        include: { user: { select: { id: true, publicId: true, name: true, email: true, status: true } } },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
      },
    },
  });
  return (
    <PageBody>
      <PageHeader
        eyebrow="People"
        title="Clients"
        description="Client companies and the people who sign in to the client portal. Each person gets a ZDEV-CLI ID that is never reused."
        actions={<ButtonLink href="/portal/clients/new" variant="dark">Invite client</ButtonLink>}
      />
      <div className="mt-6 space-y-4">
        {orgs.length ? (
          orgs.map((o) => (
            <section key={o.id} className="rounded-card border border-line bg-surface">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-3.5">
                <h2 className="font-semibold">{o.companyName}</h2>
                <span className="text-xs text-graphite">{o.industry ?? ""}</span>
              </div>
              <ul className="divide-y divide-line">
                {o.contacts.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
                    <span className="w-32 font-mono text-xs">{c.user.publicId}</span>
                    <span className="min-w-0 flex-1">
                      {canManage ? (
                        <Link href={`/portal/clients/${c.user.id}`} className="font-semibold hover:text-signal-ink">{c.user.name}</Link>
                      ) : (
                        <span className="font-semibold">{c.user.name}</span>
                      )}
                      {c.isPrimary && <span className="ml-2 text-xs text-graphite">Primary contact</span>}
                      <span className="block text-xs text-graphite">{c.jobTitle ?? c.user.email}</span>
                    </span>
                    <StatusBadge status={c.user.status} />
                  </li>
                ))}
                {!o.contacts.length && <li className="px-5 py-3 text-sm text-graphite">No contacts yet.</li>}
              </ul>
            </section>
          ))
        ) : (
          <EmptyState title="No clients yet" body="Invite a client contact. Their company is created with them." />
        )}
      </div>
    </PageBody>
  );
}
