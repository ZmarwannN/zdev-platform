import { Checkbox, SelectField, TextArea, TextField } from "@/components/portal/fields";

type M = { title?: string; description?: string | null; dueDate?: Date | null; status?: string; requiresClientApproval?: boolean; order?: number };

const STATUS_OPTIONS = [
  { value: "PLANNED", label: "Planned" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "AWAITING_APPROVAL", label: "Ready for client approval" },
  { value: "DONE", label: "Done" },
];

export function MilestoneFields({ m = {}, prefix }: { m?: M; prefix: string }) {
  const status = m.status === "APPROVED" ? "APPROVED" : (m.status ?? "PLANNED");
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField idPrefix={prefix} name="title" label="Title" required defaultValue={m.title} className="sm:col-span-2" />
      <TextArea idPrefix={prefix} name="description" label="Description" rows={2} defaultValue={m.description} className="sm:col-span-2" />
      <TextField idPrefix={prefix} name="dueDate" label="Due date" type="date" defaultValue={m.dueDate ? m.dueDate.toISOString().slice(0, 10) : ""} />
      <SelectField
        idPrefix={prefix}
        name="status"
        label="Status"
        required
        defaultValue={status}
        options={status === "APPROVED" ? [{ value: "APPROVED", label: "Approved by client" }, { value: "DONE", label: "Done" }] : STATUS_OPTIONS}
      />
      <TextField idPrefix={prefix} name="order" label="Order" type="number" defaultValue={m.order ?? 0} />
      <div className="sm:col-span-2">
        <Checkbox name="requiresClientApproval" label="Needs client approval" hint="The client approves it in their portal when you set it to ready." defaultChecked={m.requiresClientApproval} />
      </div>
    </div>
  );
}
