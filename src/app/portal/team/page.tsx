import Link from "next/link";
import { ActionForm } from "@/components/portal/form";
import { Badge, EmptyState, PageBody, PageHeader } from "@/components/portal/page";
import { aiConfigured, getAiTeammate } from "@/lib/ai/teammate";
import { ButtonLink } from "@/components/ui";
import { requirePagePermission } from "@/lib/auth/dal";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { createAiTeammate } from "../people/actions";
import { StatusBadge } from "../people/account-panels";

export const metadata = { title: "Team" };

const filters = ["ALL", "ACTIVE", "INVITED", "DEACTIVATED"] as const;
const label = { ALL: "All", ACTIVE: "Active", INVITED: "Invited", DEACTIVATED: "Deactivated" };

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePagePermission("employees.manage");
  const { status } = await searchParams;
  const active = filters.find((f) => f === status) ?? "ALL";
  const [ai, people] = await Promise.all([getAiTeammate(), db.user.findMany({
    where: { role: { not: "CLIENT" }, ...(active === "ALL" ? {} : { status: active }) },
    include: { employeeProfile: { select: { title: true, department: true } } },
    orderBy: { publicId: "asc" },
  })]);
  const keySet = aiConfigured();
  return (
    <PageBody>
      <PageHeader
        eyebrow="People"
        title="Team"
        description="Employees and their Z.Dev IDs. IDs are issued in order and never reused."
        actions={<ButtonLink href="/portal/team/new" variant="dark">Invite team member</ButtonLink>}
      />
      <section aria-labelledby="ai-teammate" className="relative mt-6 overflow-hidden rounded-card border border-ink bg-ink p-5 text-paper sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#a3a39d]">
              <span className="size-1.5 rounded-full bg-signal" aria-hidden="true" /> AI teammate
            </p>
            <h2 id="ai-teammate" className="mt-1 font-display text-xl font-bold">
              {ai ? `${ai.name} · ${ai.publicId}` : "Add Claude to the team"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#cfcfc9]">
              Add Claude to a project, then assign it tasks. It reads the task and the project brief, does the work (code, plans, specs, copy, reviews), posts the result as a comment and moves the task to In review. Comment on its task to ask for changes. It never signs in and only sees the task it&apos;s given.
            </p>
            {!keySet && (
              <p className="mt-3 rounded-lg border border-[#3a3a3a] px-3 py-2 text-sm text-[#e8e8e2]">
                Needs an Anthropic API key: add <code className="font-mono text-signal">ANTHROPIC_API_KEY</code> in Vercel → Settings → Environment Variables, then redeploy.
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {ai ? (
              <>
                <Badge tone={ai.status !== "ACTIVE" ? "neutral" : keySet ? "good" : "signal"}>{ai.status === "ACTIVE" ? (keySet ? "Ready" : "Waiting for key") : "Paused"}</Badge>
                <Link href={`/portal/team/${ai.id}`} className="flex min-h-10 items-center rounded-lg border border-[#3a3a3a] px-4 text-sm font-semibold hover:border-paper">
                  Manage
                </Link>
              </>
            ) : (
              <ActionForm action={createAiTeammate} submitLabel="Add Claude to the team" variant="primary">{null}</ActionForm>
            )}
          </div>
        </div>
      </section>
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
                      <span className="block text-xs text-graphite">{u.isAi ? "AI teammate · never signs in" : (u.employeeProfile?.title ?? u.email)}</span>
                    </td>
                    <td className="px-5 py-3">{ROLE_LABELS[u.role]}</td>
                    <td className="px-5 py-3"><StatusBadge status={u.status} /></td>
                    <td className="px-5 py-3 text-graphite">{u.isAi ? "—" : u.lastLoginAt ? u.lastLoginAt.toLocaleDateString("en-GB") : "Never"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Nobody here yet" body="Invite a developer or project manager. They get a link to set their own password." />
        )}
      </div>
    </PageBody>
  );
}
