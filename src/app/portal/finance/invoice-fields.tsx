import { SelectField, TextArea, TextField } from "@/components/portal/fields";
import { ItemsEditor } from "./items-editor";

type I = {
  organizationId?: string;
  projectId?: string | null;
  currency?: string;
  issueDate?: Date | null;
  dueDate?: Date | null;
  taxRateBp?: number;
  notes?: string | null;
  items?: { description: string; quantity: number; unitPrice: number }[];
};
const iso = (d?: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export function InvoiceFields({
  i = {},
  orgs,
  projects,
}: {
  i?: I;
  orgs: { id: string; companyName: string }[];
  projects: { id: string; name: string; publicId: string; organization: { companyName: string } | null }[];
}) {
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          name="organizationId"
          label="Client company"
          required
          defaultValue={i.organizationId ?? ""}
          options={[{ value: "", label: "Choose…" }, ...orgs.map((o) => ({ value: o.id, label: o.companyName }))]}
        />
        <SelectField
          name="projectId"
          label="Project"
          defaultValue={i.projectId ?? ""}
          options={[{ value: "", label: "None" }, ...projects.map((p) => ({ value: p.id, label: `${p.name} · ${p.organization?.companyName ?? ""}` }))]}
          hint="Must belong to the same client."
        />
        <TextField name="issueDate" label="Issue date" type="date" defaultValue={iso(i.issueDate)} hint="Defaults to the day you send it." />
        <TextField name="dueDate" label="Due date" type="date" defaultValue={iso(i.dueDate)} hint="Needed before sending." />
        <TextField name="currency" label="Currency" required defaultValue={i.currency ?? "USD"} hint="3-letter code, e.g. USD, EGP, SAR." />
        <TextField name="taxRate" label="Tax (%)" type="number" defaultValue={i.taxRateBp ? i.taxRateBp / 100 : ""} />
      </div>
      <ItemsEditor initial={i.items ?? []} currency={i.currency ?? "USD"} />
      <TextArea name="notes" label="Notes and payment details" rows={3} defaultValue={i.notes} hint="Bank details or payment instructions shown on the invoice." />
    </>
  );
}
