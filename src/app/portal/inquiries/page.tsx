import Link from "next/link";
import { Badge, EmptyState, PageBody, PageHeader } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { INQUIRY_STATUS as STATUS } from "@/lib/inquiry-status";

export const metadata = { title: "Inquiries" };


const filters = ["ALL", "NEW", "CONTACTED", "CONVERTED", "CLOSED"] as const;

export default async function InquiriesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePagePermission("inquiries.manage");
  const { status } = await searchParams;
  const active = filters.find((f) => f === status) ?? "ALL";
  const inquiries = await db.inquiry.findMany({
    where: active === "ALL" ? {} : { status: active },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return (
    <PageBody>
      <PageHeader eyebrow="Business" title="Inquiries" description="Project requests from the website's contact form." />
      <div role="group" aria-label="Filter by status" className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {filters.map((f) => (
          <Link
            key={f}
            href={f === "ALL" ? "/portal/inquiries" : `/portal/inquiries?status=${f}`}
            aria-current={active === f ? "page" : undefined}
            className={`flex min-h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium ${active === f ? "border-ink bg-ink text-paper" : "border-line-strong bg-surface"}`}
          >
            {f === "ALL" ? "All" : STATUS[f].label}
          </Link>
        ))}
      </div>
      <div className="mt-5">
        {inquiries.length ? (
          <div className="overflow-x-auto rounded-card border border-line bg-surface">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-line text-xs text-graphite">
                <tr>
                  <th className="px-5 py-3 font-medium">From</th>
                  <th className="px-5 py-3 font-medium">Project type</th>
                  <th className="px-5 py-3 font-medium">Budget</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Received</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {inquiries.map((q) => (
                  <tr key={q.id} className="hover:bg-paper">
                    <td className="px-5 py-3">
                      <Link href={`/portal/inquiries/${q.id}`} className="font-semibold hover:text-signal-ink">
                        {q.name}
                      </Link>
                      <span className="block text-xs text-graphite">{q.company ?? q.email}</span>
                    </td>
                    <td className="px-5 py-3">{q.projectType}</td>
                    <td className="px-5 py-3">{q.budget}</td>
                    <td className="px-5 py-3">
                      <Badge tone={STATUS[q.status].tone}>{STATUS[q.status].label}</Badge>
                    </td>
                    <td className="px-5 py-3 text-graphite">{q.createdAt.toLocaleDateString("en-GB")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No inquiries here" body="New requests from the contact form appear in this list." />
        )}
      </div>
    </PageBody>
  );
}
