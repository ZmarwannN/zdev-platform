import { TextArea, TextField } from "@/components/portal/fields";
import { ActionForm } from "@/components/portal/form";
import { PageBody, PageHeader, Panel } from "@/components/portal/page";
import { saveContactSettings } from "@/app/portal/content/actions";
import { requirePagePermission } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import type { ContactSettings } from "@/lib/content";

export const metadata = { title: "Company settings" };

export default async function SettingsPage() {
  await requirePagePermission("settings.manage");
  const row = await db.siteSetting.findUnique({ where: { key: "contact" } });
  const c = (row?.value ?? {}) as ContactSettings;
  return (
    <PageBody>
      <PageHeader eyebrow="System" title="Company settings" description="Contact details shown in the website footer and on the contact page." />
      <div className="mt-6 max-w-3xl">
        <ActionForm action={saveContactSettings}>
          <Panel title="Contact details">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="email" label="Business email" type="email" defaultValue={c.email} />
              <TextField name="phone" label="Phone" defaultValue={c.phone} />
              <TextField name="whatsapp" label="WhatsApp number" defaultValue={c.whatsapp} hint="With country code, e.g. +20…" />
              <TextField name="location" label="Location" defaultValue={c.location} />
              <TextArea
                name="socials"
                label="Social links"
                className="sm:col-span-2"
                rows={4}
                defaultValue={(c.socials ?? []).map((s) => `${s.label} | ${s.url}`).join("\n")}
                placeholder="LinkedIn | https://linkedin.com/company/…"
                hint='One per line, as "Label | https://…".'
              />
            </div>
          </Panel>
        </ActionForm>
      </div>
    </PageBody>
  );
}
