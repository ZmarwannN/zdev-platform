import Link from "next/link";
import { Badge, PageBody, PageHeader } from "@/components/portal/page";
import { ButtonLink } from "@/components/ui";
import { requirePagePermission } from "@/lib/auth/dal";
import { db } from "@/lib/db";

export const metadata = { title: "Services" };

export default async function ServicesAdminPage() {
  await requirePagePermission("content.manage");
  const services = await db.service.findMany({ orderBy: { order: "asc" } });
  return (
    <PageBody>
      <PageHeader
        eyebrow="Website"
        title="Services"
        description="The services listed on the website, each with its own page and inquiry button."
        actions={<ButtonLink href="/portal/content/services/new" variant="dark">New service</ButtonLink>}
      />
      <ul className="mt-6 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {services.map((s) => (
          <li key={s.id}>
            <Link href={`/portal/content/services/${s.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4 hover:bg-paper">
              <span className="w-6 font-mono text-xs text-graphite">{s.order}</span>
              <span className="font-semibold">{s.title}</span>
              <span className="ml-auto">{s.published ? <Badge tone="good">Published</Badge> : <Badge>Hidden</Badge>}</span>
            </Link>
          </li>
        ))}
      </ul>
    </PageBody>
  );
}
