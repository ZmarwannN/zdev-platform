import Link from "next/link";
import { Badge, EmptyState, PageBody, PageHeader } from "@/components/portal/page";
import { ButtonLink } from "@/components/ui";
import { requirePagePermission } from "@/lib/auth/dal";
import { db } from "@/lib/db";

export const metadata = { title: "Testimonials" };

export default async function TestimonialsAdminPage() {
  await requirePagePermission("content.manage");
  const items = await db.testimonial.findMany({ orderBy: { order: "asc" } });
  const add = <ButtonLink href="/portal/content/testimonials/new" variant="dark">Add testimonial</ButtonLink>;
  return (
    <PageBody>
      <PageHeader eyebrow="Website" title="Testimonials" description="Only genuine testimonials, shown on the home page once published." actions={add} />
      <div className="mt-6">
        {items.length ? (
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {items.map((t) => (
              <li key={t.id}>
                <Link href={`/portal/content/testimonials/${t.id}`} className="flex flex-wrap items-center gap-3 px-5 py-4 hover:bg-paper">
                  <span className="font-semibold">{t.author}</span>
                  {t.company && <span className="text-sm text-graphite">{t.company}</span>}
                  <span className="ml-auto">{t.published ? <Badge tone="good">Published</Badge> : <Badge>Draft</Badge>}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No testimonials yet" body="Add one when a client agrees to share their experience. The section stays hidden on the website until then." action={add} />
        )}
      </div>
    </PageBody>
  );
}
