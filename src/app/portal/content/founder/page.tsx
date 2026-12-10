import Link from "next/link";
import { TextArea, TextField } from "@/components/portal/fields";
import { ActionForm } from "@/components/portal/form";
import { ImageUploader } from "@/components/portal/image-uploader";
import { PageBody, PageHeader, Panel } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { saveFounder } from "../actions";

export const metadata = { title: "Founder profile" };

type LinkItem = { label: string; url: string };

export default async function FounderAdminPage() {
  await requirePagePermission("content.manage");
  const f = await db.founderProfile.findUnique({ where: { id: "founder" } });
  const links = ((f?.links as LinkItem[] | null) ?? []).map((l) => `${l.label} | ${l.url}`).join("\n");
  return (
    <PageBody>
      <PageHeader
        eyebrow="Website"
        title="Founder profile"
        description="Your public founder page. Only add facts you're happy to publish; empty sections are hidden."
        actions={<Link href="/founder" target="_blank" className="text-sm font-semibold underline underline-offset-4">View on website</Link>}
      />
      <div className="mt-6 max-w-3xl">
        <ActionForm action={saveFounder}>
          <Panel title="Introduction">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="name" label="Full name" required defaultValue={f?.name} />
              <TextField name="headline" label="Headline" required defaultValue={f?.headline} />
              <TextArea name="intro" label="Professional introduction" required className="sm:col-span-2" rows={6} defaultValue={f?.intro} />
              <div className="sm:col-span-2">
                <ImageUploader name="photoUrl" label="Photo" max={1} aspect="aspect-[4/5]" defaultValue={f?.photoUrl ? [f.photoUrl] : []} hint="A portrait works best (4:5). PNG, JPG or WebP." />
              </div>
            </div>
          </Panel>
          <Panel title="Expertise">
            <div className="grid gap-5">
              <TextArea name="interests" label="Technical interests" rows={4} defaultValue={f?.interests.join("\n")} hint="One per line." />
              <TextArea name="skills" label="Skills and technologies" rows={3} defaultValue={f?.skills.join(", ")} hint="Comma-separated, e.g. TypeScript, React, PostgreSQL." />
              <TextArea name="philosophy" label="Development philosophy" rows={4} defaultValue={f?.philosophy} />
              <TextArea name="vision" label="Vision for Z.Dev" rows={4} defaultValue={f?.vision} />
            </div>
          </Panel>
          <Panel title="Contact">
            <div className="grid gap-5">
              <TextField name="email" label="Public email" type="email" defaultValue={f?.email} />
              <TextArea name="links" label="Links" rows={3} defaultValue={links} placeholder="LinkedIn | https://linkedin.com/in/…" hint='One per line, as "Label | https://…".' />
            </div>
          </Panel>
        </ActionForm>
      </div>
    </PageBody>
  );
}
