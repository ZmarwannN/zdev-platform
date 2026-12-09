import { SelectField, TextArea, TextField } from "@/components/portal/fields";
import { options, PRIORITY, TASK_STATUS } from "@/lib/projects/labels";

type T = {
  title?: string;
  description?: string | null;
  status?: string;
  priority?: string;
  assigneeId?: string | null;
  milestoneId?: string | null;
  dueDate?: Date | null;
  estimateHours?: number | null;
};

export function TaskFields({
  t = {},
  team,
  milestones,
  prefix,
}: {
  t?: T;
  team: { id: string; name: string }[];
  milestones: { id: string; title: string }[];
  prefix: string;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField idPrefix={prefix} name="title" label="Title" required defaultValue={t.title} className="sm:col-span-2" />
      <TextArea idPrefix={prefix} name="description" label="Details" rows={4} defaultValue={t.description} className="sm:col-span-2" />
      <SelectField idPrefix={prefix} name="status" label="Status" required defaultValue={t.status ?? "TODO"} options={options(TASK_STATUS)} />
      <SelectField idPrefix={prefix} name="priority" label="Priority" required defaultValue={t.priority ?? "MEDIUM"} options={options(PRIORITY)} />
      <SelectField
        idPrefix={prefix}
        name="assigneeId"
        label="Assignee"
        defaultValue={t.assigneeId ?? ""}
        options={[{ value: "", label: "Unassigned" }, ...team.map((m) => ({ value: m.id, label: m.name }))]}
        hint="Only people on the project team."
      />
      <SelectField
        idPrefix={prefix}
        name="milestoneId"
        label="Milestone"
        defaultValue={t.milestoneId ?? ""}
        options={[{ value: "", label: "None" }, ...milestones.map((m) => ({ value: m.id, label: m.title }))]}
      />
      <TextField idPrefix={prefix} name="dueDate" label="Due date" type="date" defaultValue={t.dueDate ? t.dueDate.toISOString().slice(0, 10) : ""} />
      <TextField idPrefix={prefix} name="estimateHours" label="Estimate (hours)" type="number" defaultValue={t.estimateHours ?? ""} />
    </div>
  );
}
