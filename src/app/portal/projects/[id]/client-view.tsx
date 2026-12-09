import { TextArea, TextField } from "@/components/portal/fields";
import { ActionForm } from "@/components/portal/form";
import { Badge, Panel } from "@/components/portal/page";
import { db } from "@/lib/db";
import { CHANGE_STATUS, fmtDate, MILESTONE_STATUS, REVIEW_STATUS } from "@/lib/projects/labels";
import { createChangeRequest, reviewDeliverable, reviewMilestone } from "../actions";
import { FilesPanel } from "../files-panel";
import { ReviewForm } from "../review-form";
import { Meta, ProgressBar } from "../ui";

// What a client sees. Only client-safe fields are selected here: no budget,
// tasks, internal updates or team details beyond names.

export async function ClientProjectView({ projectId, meId }: { projectId: string; meId: string }) {
  const p = await db.project.findUniqueOrThrow({
    where: { id: projectId },
    select: {
      description: true,
      progress: true,
      startDate: true,
      dueDate: true,
      manager: { select: { name: true } },
      milestones: {
        orderBy: [{ order: "asc" }, { dueDate: "asc" }],
        select: { id: true, title: true, description: true, dueDate: true, status: true, requiresClientApproval: true, approvedAt: true, clientNote: true },
      },
      deliverables: {
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, description: true, url: true, fileId: true, status: true, clientNote: true, createdAt: true, reviewedAt: true },
      },
      progressReports: {
        where: { visibleToClient: true },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, period: true, summary: true, createdAt: true },
      },
      changeRequests: {
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, description: true, status: true, response: true, createdAt: true },
      },
    },
  });
  const waiting = p.milestones.filter((m) => m.status === "AWAITING_APPROVAL" && m.requiresClientApproval).length + p.deliverables.filter((d) => d.status === "SUBMITTED").length;

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
      <div className="min-w-0 space-y-6">
        {waiting > 0 && (
          <p role="status" className="rounded-lg border border-signal/40 bg-signal-soft px-4 py-3 text-sm font-semibold text-signal-ink">
            {waiting} item{waiting === 1 ? " is" : "s are"} waiting for your review below.
          </p>
        )}
        <Panel title="Milestones">
          {p.milestones.length ? (
            <ol className="space-y-3">
              {p.milestones.map((m) => {
                const needsYou = m.status === "AWAITING_APPROVAL" && m.requiresClientApproval;
                return (
                  <li key={m.id} className={`rounded-lg border p-4 ${needsYou ? "border-signal" : "border-line"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">{m.title}</p>
                      <Badge tone={MILESTONE_STATUS[m.status].tone}>
                        {m.status === "AWAITING_APPROVAL" && !m.requiresClientApproval ? "In review" : MILESTONE_STATUS[m.status].label}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-graphite">
                      Due {fmtDate(m.dueDate)}
                      {m.approvedAt && ` · you approved it on ${fmtDate(m.approvedAt)}`}
                    </p>
                    {m.description && <p className="mt-2 text-sm">{m.description}</p>}
                    {m.clientNote && !needsYou && <p className="mt-2 text-sm text-graphite">Your notes: {m.clientNote}</p>}
                    {needsYou && <ReviewForm action={reviewMilestone.bind(null, m.id)} what="milestone" id={m.id} />}
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="text-sm text-graphite">The team is planning the milestones.</p>
          )}
        </Panel>

        <Panel title="Deliverables">
          {p.deliverables.length ? (
            <ul className="space-y-3">
              {p.deliverables.map((d) => (
                <li key={d.id} className={`rounded-lg border p-4 ${d.status === "SUBMITTED" ? "border-signal" : "border-line"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">{d.title}</p>
                    <Badge tone={REVIEW_STATUS[d.status].tone}>{d.status === "SUBMITTED" ? "Waiting for you" : REVIEW_STATUS[d.status].label}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-graphite">Sent {fmtDate(d.createdAt)}</p>
                  {d.description && <p className="mt-2 text-sm">{d.description}</p>}
                  {d.url && (
                    <a href={d.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold underline underline-offset-4">
                      Open deliverable ↗
                    </a>
                  )}
                  {d.fileId && (
                    <a href={`/portal/files/${d.fileId}`} className="mt-2 ml-0 inline-flex min-h-10 items-center text-sm font-semibold underline underline-offset-4 sm:ml-4">
                      Download file
                    </a>
                  )}
                  {d.clientNote && d.status !== "SUBMITTED" && <p className="mt-2 text-sm text-graphite">Your notes: {d.clientNote}</p>}
                  {d.status === "SUBMITTED" && <ReviewForm action={reviewDeliverable.bind(null, d.id)} what="deliverable" id={d.id} />}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-graphite">Work sent to you for review appears here.</p>
          )}
        </Panel>

        <FilesPanel projectId={projectId} meId={meId} asClient canUpload canManage={false} hasClient />

        <Panel title="Updates from the team">
          {p.progressReports.length ? (
            <ul className="space-y-4">
              {p.progressReports.map((r) => (
                <li key={r.id}>
                  <p className="text-sm font-semibold">{r.period}</p>
                  <p className="text-xs text-graphite">{fmtDate(r.createdAt)}</p>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed">{r.summary}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-graphite">No updates yet.</p>
          )}
        </Panel>
      </div>

      <div className="space-y-6">
        <Panel title="Summary">
          <ProgressBar value={p.progress} />
          <div className="mt-5">
            <Meta items={[["Started", fmtDate(p.startDate)], ["Due", fmtDate(p.dueDate)], ["Your contact", p.manager?.name ?? "Z.Dev team"]]} />
          </div>
          {p.description && <p className="mt-5 whitespace-pre-line border-t border-line pt-4 text-sm leading-relaxed">{p.description}</p>}
        </Panel>
        <Panel title="Request a change">
          <ActionForm action={createChangeRequest.bind(null, projectId)} submitLabel="Send request">
            <TextField idPrefix="cr" name="title" label="Short title" required />
            <TextArea idPrefix="cr" name="description" label="What would you like changed?" required rows={4} />
          </ActionForm>
          {p.changeRequests.length > 0 && (
            <ul className="mt-5 space-y-3 border-t border-line pt-4">
              {p.changeRequests.map((c) => (
                <li key={c.id} className="text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{c.title || "Change request"}</span>
                    <Badge tone={CHANGE_STATUS[c.status].tone}>{CHANGE_STATUS[c.status].label}</Badge>
                  </div>
                  <p className="text-xs text-graphite">{fmtDate(c.createdAt)}</p>
                  {c.response && <p className="mt-1 rounded bg-paper px-3 py-2">Z.Dev: {c.response}</p>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
