import Link from "next/link";
import { Badge, EmptyState, PageBody, PageHeader } from "@/components/portal/page";
import { StatusBadge } from "@/components/status-badge";
import { ButtonLink } from "@/components/ui";
import { requirePagePermission } from "@/lib/auth/dal";
import { db } from "@/lib/db";

export const metadata = { title: "Portfolio" };

export default async function PortfolioAdminPage() {
  await requirePagePermission("content.manage");
  const projects = await db.portfolioProject.findMany({ orderBy: [{ published: "desc" }, { order: "asc" }] });
  return (
    <PageBody>
      <PageHeader
        eyebrow="Website"
        title="Portfolio"
        description="Projects shown on the public portfolio and founder page. Only published projects are visible."
        actions={<ButtonLink href="/portal/content/portfolio/new" variant="dark">New project</ButtonLink>}
      />
      <div className="mt-6">
        {projects.length ? (
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {projects.map((p) => (
              <li key={p.id}>
                <Link href={`/portal/content/portfolio/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 hover:bg-paper">
                  <span className="font-semibold">{p.name}</span>
                  <span className="font-mono text-xs text-graphite">{p.category}</span>
                  {p.status ? <StatusBadge status={p.status} /> : <Badge>Status not confirmed</Badge>}
                  <span className="ml-auto flex gap-2">
                    {p.featured && <Badge tone="info">Featured</Badge>}
                    {p.published ? <Badge tone="good">Published</Badge> : <Badge>Draft</Badge>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No projects yet" action={<ButtonLink href="/portal/content/portfolio/new" variant="dark">New project</ButtonLink>} />
        )}
      </div>
    </PageBody>
  );
}
