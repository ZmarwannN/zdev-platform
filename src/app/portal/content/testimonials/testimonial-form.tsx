import { Checkbox, TextArea, TextField } from "@/components/portal/fields";
import { ActionForm, type FormAction } from "@/components/portal/form";
import { Panel } from "@/components/portal/page";
import type { Testimonial } from "@/generated/prisma/client";

export function TestimonialForm({ action, t }: { action: FormAction; t?: Testimonial }) {
  return (
    <ActionForm action={action} submitLabel={t ? "Save changes" : "Add testimonial"}>
      <Panel>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="author" label="Author" required defaultValue={t?.author} />
          <TextField name="company" label="Company / role" defaultValue={t?.company} />
          <TextArea name="quote" label="Quote" required className="sm:col-span-2" rows={4} defaultValue={t?.quote} hint="Use the client's own words, with their permission." />
          <TextField name="order" label="Sort order" type="number" defaultValue={t?.order ?? 0} />
          <Checkbox name="published" label="Published" defaultChecked={t?.published} hint="The home page shows the testimonials section only when at least one is published." />
        </div>
      </Panel>
    </ActionForm>
  );
}
