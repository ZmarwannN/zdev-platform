import Link from "next/link";
import { notFound } from "next/navigation";
import { SelectField } from "@/components/portal/fields";
import { ActionForm } from "@/components/portal/form";
import { Badge, PageBody, PageHeader, Panel } from "@/components/portal/page";
import { setInquiryStatus } from "@/app/portal/content/actions";
import { requirePagePermission } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { INQUIRY_STATUS as STATUS } from "@/lib/inquiry-status";

export default async function InquiryPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("inquiries.manage");
  const { id } = await params;
  const q = /^[0-9a-f-]{36}$/.test(id) ? await db.inquiry.findUnique({ where: { id } }) : null;
  if (!q) notFound();
  const rows: [string, string | null][] = [
    ["Email", q.email],
    ["Company", q.company],
    ["Project type", q.projectType],
    ["Budget", q.budget],
    ["Timeline", q.timeline],
    ["From service page", q.serviceSlug],
    ["Received", q.createdAt.toLocaleString("en-GB")],
  ];
  return (
    <PageBody>
      <Link href="/portal/inquiries" className="text-sm font-medium text-graphite hover:text-ink">← All inquiries</Link>
      <div className="mt-4">
        <PageHeader title={q.name} actions={<Badge tone={STATUS[q.status].tone}>{STATUS[q.status].label}</Badge>} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Panel title="Message">
          <p className="whitespace-pre-line text-sm leading-relaxed">{q.message}</p>
        </Panel>
        <div className="space-y-6">
          <Panel title="Details">
            <dl className="space-y-3 text-sm">
              {rows.filter(([, v]) => v).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-graphite">{k}</dt>
                  <dd className="break-words font-medium">{k === "Email" ? <a href={`mailto:${v}`} className="underline underline-offset-4">{v}</a> : v}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel title="Status">
            <ActionForm action={setInquiryStatus.bind(null, q.id)} submitLabel="Update status">
              <SelectField
                name="status"
                label="Status"
                required
                defaultValue={q.status}
                options={Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label }))}
              />
            </ActionForm>
          </Panel>
        </div>
      </div>
    </PageBody>
  );
}
