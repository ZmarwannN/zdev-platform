import { PageBody, PageHeader } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { saveService } from "../../actions";
import { ServiceForm } from "../service-form";

export const metadata = { title: "New service" };

export default async function NewServicePage() {
  await requirePagePermission("content.manage");
  return (
    <PageBody>
      <PageHeader eyebrow="Services" title="New service" />
      <div className="mt-6 max-w-3xl">
        <ServiceForm action={saveService.bind(null, null)} />
      </div>
    </PageBody>
  );
}
