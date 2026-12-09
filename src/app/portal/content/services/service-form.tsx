import { Checkbox, SelectField, TextArea, TextField } from "@/components/portal/fields";
import { ActionForm, type FormAction } from "@/components/portal/form";
import { Panel } from "@/components/portal/page";
import type { Service } from "@/generated/prisma/client";

const icons = ["globe", "app", "code", "layers", "chart", "database", "plug", "flow", "pen", "wrench"];

export function ServiceForm({ action, service }: { action: FormAction; service?: Service }) {
  return (
    <ActionForm action={action} submitLabel={service ? "Save changes" : "Create service"}>
      <Panel>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="title" label="Title" required defaultValue={service?.title} />
          <TextField name="slug" label="URL slug" defaultValue={service?.slug} hint="Leave empty to generate from the title." />
          <TextArea name="summary" label="One-line summary" required className="sm:col-span-2" rows={2} defaultValue={service?.summary} />
          <TextArea name="description" label="Description" required className="sm:col-span-2" rows={8} defaultValue={service?.description} hint="Blank lines separate paragraphs." />
          <TextArea name="features" label="What's included" className="sm:col-span-2" rows={6} defaultValue={service?.features.join("\n")} hint="One per line." />
          <SelectField name="icon" label="Icon" defaultValue={service?.icon} options={[{ value: "", label: "Default" }, ...icons.map((i) => ({ value: i, label: i }))]} />
          <TextField name="order" label="Sort order" type="number" defaultValue={service?.order ?? 0} />
          <Checkbox name="published" label="Published" defaultChecked={service?.published ?? true} hint="Visible on the website." />
        </div>
      </Panel>
    </ActionForm>
  );
}
