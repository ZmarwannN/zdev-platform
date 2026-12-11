import Link from "next/link";
import { EmptyState, PageBody, PageHeader } from "@/components/portal/page";
import { ButtonLink } from "@/components/ui";
import { requirePagePermission } from "@/lib/auth/dal";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { StatusBadge } from "../people/account-panels";

export const metadata = { title: "Team" };

const filters = ["ALL", "ACTIVE", "INVITED", "DEACTIVATED"] as const;
const label = { ALL: "All", ACTIVE: "Active", INVITED: "Invited", DEACTIVATED: "Deactivated" };

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePagePermission("employees.manage");
  const { status } = await searchParams;
  const active = filters.find((f) => f === status) ?? "ALL";
  const people = await db.user.findMany({
    where: { role: { not: "CLIENT" }, ...(active === "ALL" ? {} : { status: active }) },
    include: { employeeProfile: { select: { title: true, department: true } } },
    orderBy: { publicId: "asc" },
  });
  return (
    <PageBody>
      <PageHeader
        eyebrow="People"
        title="Team"
        description="Employees and their Z.Dev IDs. IDs are issued in order and never reused."
        actions={<ButtonLink href="/portal/team/new" variant="dark">Add team member</ButtonLink>}
      />
      <div role="group" aria-label="Filter by status" className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {filters.map((f) => (
          <Link
            key={f}
            href={f === "ALL" ? "/portal/team" : `/portal/team?status=${f}`}
            aria-current={active === f ? "page" : undefined}
            className={`flex min-h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium ${active === f ? "border-ink bg-ink text-paper" : "border-line-strong bg-surface"}`}
          >
            {label[f]}
          </Link>
        ))}
      </div>
      <div className="mt-5">
        {people.length ? (
          <div className="overflow-x-auto rounded-card border border-line bg-surface">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-line text-xs text-graphite">
                <tr>
                  <th className="px-5 py-3 font-medium">ID</th>
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Last sign-in</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {people.map((u) => (
                  <tr key={u.id} className="hover:bg-paper">
                    <td className="px-5 py-3 font-mono text-xs">{u.publicId}</td>
                    <td className="px-5 py-3">
                      {u.role === "OWNER" ? (
                        <span className="font-semibold">{u.name}</span>
                      ) : (
                        <Link href={`/portal/team/${u.id}`} className="font-semibold hover:text-signal-ink">{u.name}</Link>
                      )}
                      <span className="block text-xs text-graphite">{u.employeeProfile?.title ?? u.email}</span>
                    </td>
                    <td className="px-5 py-3">{ROLE_LABELS[u.role]}</td>
                    <td className="px-5 py-3"><StatusBadge status={u.status} /></td>
                    <td className="px-5 py-3 text-graphite">{u.lastLoginAt ? u.lastLoginAt.toLocaleDateString("en-GB") : "Never"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Nobody here yet" body="Add a developer or project manager. You give them a temporary password and they choose their own when they first sign in." />
        )}
      </div>
    </PageBody>
  );
}
