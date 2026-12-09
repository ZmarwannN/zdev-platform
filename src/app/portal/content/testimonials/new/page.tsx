import { PageBody, PageHeader } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { saveTestimonial } from "../../actions";
import { TestimonialForm } from "../testimonial-form";

export const metadata = { title: "New testimonial" };

export default async function NewTestimonialPage() {
  await requirePagePermission("content.manage");
  return (
    <PageBody>
      <PageHeader eyebrow="Testimonials" title="Add testimonial" />
      <div className="mt-6 max-w-3xl">
        <TestimonialForm action={saveTestimonial.bind(null, null)} />
      </div>
    </PageBody>
  );
}
