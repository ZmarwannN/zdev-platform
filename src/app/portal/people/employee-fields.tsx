import { SelectField, TextArea, TextField } from "@/components/portal/fields";

type Profile = {
  name?: string;
  role?: string;
  title?: string | null;
  department?: string | null;
  skills?: string[];
  phone?: string | null;
  startDate?: Date | null;
  hourlyRate?: number | null;
};

export function EmployeeFields({ p = {} }: { p?: Profile }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <TextField name="name" label="Full name" required defaultValue={p.name} />
      <SelectField
        name="role"
        label="Role"
        required
        defaultValue={p.role ?? "DEVELOPER"}
        options={[
          { value: "DEVELOPER", label: "Developer" },
          { value: "PROJECT_MANAGER", label: "Project manager" },
        ]}
      />
      <TextField name="title" label="Job title" defaultValue={p.title} placeholder="e.g. Frontend developer" />
      <TextField name="department" label="Department" defaultValue={p.department} />
      <TextArea name="skills" label="Skills" rows={2} defaultValue={p.skills?.join(", ")} hint="Separate with commas." className="sm:col-span-2" />
      <TextField name="phone" label="Phone" type="tel" defaultValue={p.phone} />
      <TextField name="startDate" label="Start date" type="date" defaultValue={p.startDate ? p.startDate.toISOString().slice(0, 10) : ""} />
      <TextField
        name="hourlyRate"
        label="Hourly rate"
        type="number"
        defaultValue={p.hourlyRate != null ? p.hourlyRate / 100 : ""}
        hint="Only the owner can see this. Used for project costs later."
      />
    </div>
  );
}
