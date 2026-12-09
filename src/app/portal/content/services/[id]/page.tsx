import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteForm } from "@/components/portal/delete-form";
import { PageBody, PageHeader } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { deleteService, saveService } from "../../actions";
import { ServiceForm } from "../service-form";

export default async function EditServicePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("content.manage");
  const { id } = await params;
  const service = /^[0-9a-f-]{36}$/.test(id) ? await db.service.findUnique({ where: { id } }) : null;
  if (!service) notFound();
  return (
    <PageBody>
      <PageHeader
        eyebrow="Services"
        title={service.title}
        actions={
          service.published && (
            <Link href={`/services/${service.slug}`} target="_blank" className="text-sm font-semibold underline underline-offset-4">
              View on website
            </Link>
          )
        }
      />
      <div className="mt-6 max-w-3xl space-y-6">
        <ServiceForm action={saveService.bind(null, service.id)} service={service} />
        <DeleteForm action={deleteService.bind(null, service.id)} what="service" />
      </div>
    </PageBody>
  );
}
