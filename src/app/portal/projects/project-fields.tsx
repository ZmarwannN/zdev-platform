import { SelectField, TextArea, TextField } from "@/components/portal/fields";
import { options, PRIORITY, PROJECT_STATUS } from "@/lib/projects/labels";

type P = {
  name?: string;
  description?: string | null;
  organizationId?: string | null;
  managerId?: string | null;
  status?: string;
  priority?: string;
  startDate?: Date | null;
  dueDate?: Date | null;
  budget?: number | null;
  currency?: string;
  progress?: number;
};

const iso = (d?: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export function ProjectFields({
  p = {},
  orgs,
  managers,
  canReassign,
  progressFromTasks,
}: {
  p?: P;
  orgs: { id: string; companyName: string }[];
  managers: { id: string; name: string; publicId: string }[];
  canReassign: boolean;
  progressFromTasks?: boolean;
}) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <TextField name="name" label="Project name" required defaultValue={p.name} className="sm:col-span-2" />
      <TextArea name="description" label="Description" rows={4} defaultValue={p.description} className="sm:col-span-2" hint="The client sees this on their portal." />
      {canReassign ? (
        <>
          <SelectField
            name="organizationId"
            label="Client company"
            defaultValue={p.organizationId ?? ""}
            options={[{ value: "", label: "Internal (no client)" }, ...orgs.map((o) => ({ value: o.id, label: o.companyName }))]}
          />
          <SelectField
            name="managerId"
            label="Project lead"
            defaultValue={p.managerId ?? ""}
            options={[{ value: "", label: "Not assigned" }, ...managers.map((m) => ({ value: m.id, label: `${m.name} (${m.publicId})` }))]}
          />
        </>
      ) : null}
      <SelectField name="status" label="Status" required defaultValue={p.status ?? "PLANNING"} options={options(PROJECT_STATUS)} />
      <SelectField name="priority" label="Priority" required defaultValue={p.priority ?? "MEDIUM"} options={options(PRIORITY)} />
      <TextField name="startDate" label="Start date" type="date" defaultValue={iso(p.startDate)} />
      <TextField name="dueDate" label="Due date" type="date" defaultValue={iso(p.dueDate)} />
      {canReassign && (
        <>
          <TextField name="budget" label="Budget" type="number" defaultValue={p.budget != null ? p.budget / 100 : ""} hint="Internal. Clients don't see this." />
          <TextField name="currency" label="Currency" defaultValue={p.currency ?? "USD"} hint="3-letter code, e.g. USD, EGP, SAR." />
        </>
      )}
      {!canReassign && <input type="hidden" name="currency" value={p.currency ?? "USD"} />}
      {progressFromTasks ? (
        <p className="text-sm text-graphite sm:col-span-2">Progress is calculated from the task board.</p>
      ) : (
        <TextField name="progress" label="Progress (%)" type="number" defaultValue={p.progress ?? 0} hint="Set by hand until the project has tasks." />
      )}
    </div>
  );
}
