import { notFound } from "next/navigation";
import { DeleteForm } from "@/components/portal/delete-form";
import { PageBody, PageHeader } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { deleteTestimonial, saveTestimonial } from "../../actions";
import { TestimonialForm } from "../testimonial-form";

export default async function EditTestimonialPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("content.manage");
  const { id } = await params;
  const t = /^[0-9a-f-]{36}$/.test(id) ? await db.testimonial.findUnique({ where: { id } }) : null;
  if (!t) notFound();
  return (
    <PageBody>
      <PageHeader eyebrow="Testimonials" title={t.author} />
      <div className="mt-6 max-w-3xl space-y-6">
        <TestimonialForm action={saveTestimonial.bind(null, t.id)} t={t} />
        <DeleteForm action={deleteTestimonial.bind(null, t.id)} what="testimonial" />
      </div>
    </PageBody>
  );
}
