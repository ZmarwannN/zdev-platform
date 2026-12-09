import { Checkbox, SelectField, TextArea, TextField } from "@/components/portal/fields";
import { ActionForm, type FormAction } from "@/components/portal/form";
import { Panel } from "@/components/portal/page";
import type { PortfolioProject } from "@/generated/prisma/client";

export function PortfolioForm({ action, project }: { action: FormAction; project?: PortfolioProject }) {
  return (
    <ActionForm action={action} submitLabel={project ? "Save changes" : "Create project"}>
      <Panel title="Basics">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="name" label="Project name" required defaultValue={project?.name} />
          <TextField name="category" label="Category" required defaultValue={project?.category} hint="Used for the filter on the portfolio page, e.g. Business systems." />
          <TextField name="slug" label="URL slug" defaultValue={project?.slug} hint="Leave empty to generate from the name." />
          <SelectField
            name="status"
            label="Status"
            defaultValue={project?.status}
            hint="Shown as a badge. Leave as Not confirmed until you're sure."
            options={[
              { value: "", label: "Not confirmed (hidden)" },
              { value: "LIVE", label: "Live" },
              { value: "IN_DEVELOPMENT", label: "In development" },
              { value: "PROTOTYPE", label: "Prototype" },
              { value: "CONCEPT", label: "Concept" },
            ]}
          />
          <TextArea name="overview" label="Overview" className="sm:col-span-2" rows={2} defaultValue={project?.overview} />
        </div>
      </Panel>
      <Panel title="Details">
        <div className="grid gap-5">
          <TextArea name="problem" label="Problem being solved" rows={4} defaultValue={project?.problem} />
          <TextArea name="role" label="My role" rows={2} defaultValue={project?.role} />
          <TextField name="technologies" label="Technologies" defaultValue={project?.technologies.join(", ")} hint="Comma-separated. Only technologies actually used." />
          <TextArea name="features" label="Key features" rows={5} defaultValue={project?.features.join("\n")} hint="One per line." />
        </div>
      </Panel>
      <Panel title="Media and links">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextArea name="images" label="Screenshot links" className="sm:col-span-2" rows={3} defaultValue={project?.images.join("\n")} hint="One https:// image link per line. The first is the cover. Direct uploads arrive with file storage in Phase 5." />
          <TextField name="liveUrl" label="Live site link" type="url" defaultValue={project?.liveUrl} />
          <TextField name="repoUrl" label="Source code link" type="url" defaultValue={project?.repoUrl} />
        </div>
      </Panel>
      <Panel title="Visibility">
        <div className="grid gap-3 sm:grid-cols-3">
          <Checkbox name="published" label="Published" defaultChecked={project?.published} hint="Visible on the website." />
          <Checkbox name="featured" label="Featured" defaultChecked={project?.featured} hint="Shown on the home page." />
          <TextField name="order" label="Sort order" type="number" defaultValue={project?.order ?? 0} />
        </div>
      </Panel>
    </ActionForm>
  );
}
