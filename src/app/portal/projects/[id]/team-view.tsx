import Link from "next/link";
import { Checkbox, inputCls, SelectField, TextArea, TextField } from "@/components/portal/fields";
import { FilesPanel } from "../files-panel";
import { ActionForm } from "@/components/portal/form";
import { Badge, Panel } from "@/components/portal/page";
import type { CurrentUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/dashboard";
import type { ProjectAccess } from "@/lib/projects/access";
import { CHANGE_STATUS, fmtDate, MILESTONE_STATUS, PRIORITY, REVIEW_STATUS, TASK_STATUS } from "@/lib/projects/labels";
import { addDeliverable, deleteMilestone, postUpdate, respondChangeRequest, saveMilestone } from "../actions";
import { MilestoneFields } from "../milestone-fields";
import { Meta, ProgressBar } from "../ui";

export async function TeamProjectView({ projectId, access, me }: { projectId: string; access: ProjectAccess; me: CurrentUser }) {
  const p = await db.project.findUniqueOrThrow({
    where: { id: projectId },
    include: {
      organization: { select: { companyName: true } },
      manager: { select: { name: true, publicId: true } },
      members: { include: { user: { select: { name: true, publicId: true, role: true } } }, orderBy: { createdAt: "asc" } },
      milestones: { orderBy: [{ order: "asc" }, { dueDate: "asc" }], include: { _count: { select: { tasks: true } } } },
      deliverables: { orderBy: { createdAt: "desc" }, include: { milestone: { select: { title: true } } } },
      progressReports: { orderBy: { createdAt: "desc" }, take: 20, include: { author: { select: { name: true } } } },
      changeRequests: { orderBy: { createdAt: "desc" }, include: { requestedBy: { select: { name: true } } } },
    },
  });
  const taskCounts = await db.task.groupBy({ by: ["status"], where: { projectId }, _count: true });
  const totalTasks = taskCounts.reduce((n, t) => n + t._count, 0);
  const manage = access.manage;
  const seeMoney = me.permissions.has("projects.manage_all");

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
      <div className="min-w-0 space-y-6">
        {p.description && (
          <Panel title="About this project">
            <p className="whitespace-pre-line text-sm leading-relaxed">{p.description}</p>
          </Panel>
        )}

        <Panel title={`Milestones (${p.milestones.length})`}>
          {p.milestones.length ? (
            <ol className="space-y-3">
              {p.milestones.map((m) => (
                <li key={m.id} className="rounded-lg border border-line p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">{m.title}</p>
                    <Badge tone={MILESTONE_STATUS[m.status].tone}>{m.status === "AWAITING_APPROVAL" ? "Waiting for client" : MILESTONE_STATUS[m.status].label}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-graphite">
                    Due {fmtDate(m.dueDate)} · {m._count.tasks} task{m._count.tasks === 1 ? "" : "s"}
                    {m.requiresClientApproval && " · needs client approval"}
                    {m.approvedAt && ` · approved ${fmtDate(m.approvedAt)}`}
                  </p>
                  {m.description && <p className="mt-2 text-sm">{m.description}</p>}
                  {m.clientNote && (
                    <p className="mt-2 rounded bg-signal-soft px-3 py-2 text-sm text-signal-ink">Client: {m.clientNote}</p>
                  )}
                  {manage && (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-sm font-semibold">Edit milestone</summary>
                      <ActionForm action={saveMilestone.bind(null, projectId, m.id)} className="mt-3">
                        <MilestoneFields m={m} prefix={`m-${m.id}`} />
                      </ActionForm>
                      <form action={deleteMilestone.bind(null, m.id)} className="mt-3">
                        <button type="submit" className="min-h-10 text-sm font-semibold text-signal-ink underline underline-offset-4">
                          Delete milestone (its tasks stay)
                        </button>
                      </form>
                    </details>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-graphite">No milestones yet.</p>
          )}
          {manage && (
            <details className="mt-4 rounded-lg border border-dashed border-line-strong p-4">
              <summary className="cursor-pointer text-sm font-semibold">Add milestone</summary>
              <ActionForm action={saveMilestone.bind(null, projectId, null)} submitLabel="Add milestone" className="mt-3">
                <MilestoneFields prefix="new-m" m={{ order: p.milestones.length }} />
              </ActionForm>
            </details>
          )}
        </Panel>

        <Panel title="Deliverables for client review">
          {p.deliverables.length ? (
            <ul className="divide-y divide-line">
              {p.deliverables.map((d) => (
                <li key={d.id} className="py-3 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      {d.url ? (
                        <a href={d.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{d.title}</a>
                      ) : d.fileId ? (
                        <a href={`/portal/files/${d.fileId}`} className="underline underline-offset-4">{d.title}</a>
                      ) : (
                        d.title
                      )}
                    </p>
                    <Badge tone={REVIEW_STATUS[d.status].tone}>{REVIEW_STATUS[d.status].label}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-graphite">
                    Sent {fmtDate(d.createdAt)}
                    {d.milestone && ` · ${d.milestone.title}`}
                  </p>
                  {d.description && <p className="mt-1 text-sm">{d.description}</p>}
                  {d.clientNote && <p className="mt-2 rounded bg-signal-soft px-3 py-2 text-sm text-signal-ink">Client: {d.clientNote}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-graphite">Nothing sent for review yet.</p>
          )}
          {manage && p.organizationId && (
            <details className="mt-4 rounded-lg border border-dashed border-line-strong p-4">
              <summary className="cursor-pointer text-sm font-semibold">Send a deliverable for review</summary>
              <ActionForm action={addDeliverable.bind(null, projectId)} submitLabel="Send to client" className="mt-3">
                <TextField idPrefix="d" name="title" label="Title" required />
                <TextField idPrefix="d" name="url" label="Link" type="url" placeholder="https://…" hint="A preview, staging build or document." />
                <div>
                  <label htmlFor="d-file" className="text-sm font-semibold">Or attach a file <span className="font-normal text-graphite">(optional, up to 4 MB)</span></label>
                  <input id="d-file" name="file" type="file" className={inputCls} />
                </div>
                <TextArea idPrefix="d" name="description" label="Notes for the client" rows={2} />
                <SelectField
                  idPrefix="d"
                  name="milestoneId"
                  label="Milestone"
                  defaultValue=""
                  options={[{ value: "", label: "None" }, ...p.milestones.map((m) => ({ value: m.id, label: m.title }))]}
                />
              </ActionForm>
            </details>
          )}
        </Panel>

        <Panel title="Progress updates">
          {manage && (
            <ActionForm action={postUpdate.bind(null, projectId)} submitLabel="Post update" className="mb-5 border-b border-line pb-5">
              <TextField idPrefix="u" name="period" label="Period" required placeholder="e.g. Week of 7 Dec" />
              <TextArea idPrefix="u" name="summary" label="What happened and what's next" required rows={4} />
              <Checkbox name="visibleToClient" label="Show to the client" defaultChecked />
            </ActionForm>
          )}
          {p.progressReports.length ? (
            <ul className="space-y-4">
              {p.progressReports.map((r) => (
                <li key={r.id}>
                  <p className="text-sm font-semibold">
                    {r.period} {!r.visibleToClient && <Badge>Internal</Badge>}
                  </p>
                  <p className="text-xs text-graphite">{r.author.name} · {fmtDate(r.createdAt)}</p>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed">{r.summary}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-graphite">No updates yet.</p>
          )}
        </Panel>

        <FilesPanel
          projectId={projectId}
          meId={me.id}
          asClient={false}
          canUpload={manage || me.permissions.has("files.upload_assigned")}
          canManage={manage}
          hasClient={!!p.organizationId}
        />

        <Panel title="Change requests from the client">
          {p.changeRequests.length ? (
            <ul className="space-y-4">
              {p.changeRequests.map((c) => (
                <li key={c.id} className="rounded-lg border border-line p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">{c.title || "Change request"}</p>
                    <Badge tone={CHANGE_STATUS[c.status].tone}>{CHANGE_STATUS[c.status].label}</Badge>
                  </div>
                  <p className="text-xs text-graphite">{c.requestedBy.name} · {fmtDate(c.createdAt)}</p>
                  <p className="mt-2 whitespace-pre-line text-sm">{c.description}</p>
                  {c.response && <p className="mt-2 rounded bg-paper px-3 py-2 text-sm">Our answer: {c.response}</p>}
                  {manage && (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-sm font-semibold">Respond</summary>
                      <ActionForm action={respondChangeRequest.bind(null, c.id)} submitLabel="Save response" className="mt-3">
                        <SelectField
                          idPrefix={`c-${c.id}`}
                          name="status"
                          label="Status"
                          required
                          defaultValue={c.status}
                          options={Object.entries(CHANGE_STATUS).map(([value, s]) => ({ value, label: s.label }))}
                        />
                        <TextArea idPrefix={`c-${c.id}`} name="response" label="Answer to the client" rows={3} defaultValue={c.response} />
                      </ActionForm>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-graphite">{p.organizationId ? "The client hasn't asked for any changes." : "Internal project: no client."}</p>
          )}
        </Panel>
      </div>

      <div className="space-y-6">
        <Panel title="Summary">
          <ProgressBar value={p.progress} label={totalTasks ? `Progress (${taskCounts.find((t) => t.status === "DONE")?._count ?? 0} of ${totalTasks} tasks done)` : "Progress"} />
          <div className="mt-5">
            <Meta
              items={[
                ["Lead", p.manager ? p.manager.name : "Not assigned"],
                ["Client", p.organization?.companyName ?? "Internal"],
                ["Start", fmtDate(p.startDate)],
                ["Due", fmtDate(p.dueDate)],
                ["Priority", PRIORITY[p.priority].label],
                ...(seeMoney ? ([["Budget", p.budget != null ? formatMoney(p.budget, p.currency) : "—"]] as [string, string][]) : []),
              ]}
            />
          </div>
        </Panel>
        <Panel title="Tasks" actions={<Link href={`/portal/projects/${projectId}/tasks`} className="text-xs font-semibold hover:text-signal-ink">Open board</Link>}>
          {totalTasks ? (
            <ul className="space-y-2 text-sm">
              {taskCounts.map((t) => (
                <li key={t.status} className="flex justify-between">
                  <span>{TASK_STATUS[t.status].label}</span>
                  <span className="font-mono">{t._count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-graphite">No tasks yet.</p>
          )}
        </Panel>
        <Panel title="Team">
          <ul className="space-y-2 text-sm">
            {p.manager && (
              <li className="flex justify-between gap-3">
                <span>{p.manager.name}</span>
                <span className="text-graphite">Lead</span>
              </li>
            )}
            {p.members.map((m) => (
              <li key={m.id} className="flex justify-between gap-3">
                <span>{m.user.name}</span>
                <span className="text-graphite">{m.projectRole ?? (m.user.role === "PROJECT_MANAGER" ? "Project manager" : "Developer")}</span>
              </li>
            ))}
            {!p.manager && !p.members.length && <li className="text-graphite">Nobody assigned yet.</li>}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
