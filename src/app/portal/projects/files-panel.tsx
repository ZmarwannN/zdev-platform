import { inputCls } from "@/components/portal/fields";
import { ActionForm } from "@/components/portal/form";
import { Badge, Panel } from "@/components/portal/page";
import { db } from "@/lib/db";
import { formatBytes } from "@/lib/files/policy";
import { fmtDate } from "@/lib/projects/labels";
import { deleteProjectFile, uploadProjectFile } from "./file-actions";

/** Project files. Clients see only files shared with them; the team sees all. */
export async function FilesPanel({
  projectId,
  meId,
  asClient,
  canUpload,
  canManage,
  hasClient,
}: {
  projectId: string;
  meId: string;
  asClient: boolean;
  canUpload: boolean;
  canManage: boolean;
  hasClient: boolean;
}) {
  const files = await db.file.findMany({
    where: { projectId, ...(asClient ? { visibility: "CLIENT" as const } : {}) },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, name: true, size: true, visibility: true, createdAt: true, uploadedById: true, uploadedBy: { select: { name: true, role: true } } },
  });
  return (
    <Panel title={`Files (${files.length})`}>
      {files.length ? (
        <ul className="-my-1 divide-y divide-line">
          {files.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
              <a href={`/portal/files/${f.id}`} className="min-w-0 flex-1 truncate font-semibold underline-offset-4 hover:underline" download>
                {f.name}
              </a>
              {!asClient && f.visibility === "CLIENT" && <Badge tone="info">Shared with client</Badge>}
              <span className="w-full text-xs text-graphite sm:w-auto">
                {formatBytes(f.size)} · {f.uploadedBy.role === "CLIENT" && !asClient ? `${f.uploadedBy.name} (client)` : f.uploadedBy.name} · {fmtDate(f.createdAt)}
              </span>
              {(f.uploadedById === meId || (canManage && !asClient)) && (
                <form action={deleteProjectFile.bind(null, f.id)}>
                  <button type="submit" className="min-h-10 text-xs font-semibold text-signal-ink underline underline-offset-4" aria-label={`Delete ${f.name}`}>Delete</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-graphite">No files yet.</p>
      )}
      {canUpload && (
        <ActionForm action={uploadProjectFile.bind(null, projectId)} submitLabel="Upload" variant="outline" className="mt-4 border-t border-line pt-4">
          <div>
            <label htmlFor="upload-file" className="text-sm font-semibold">File</label>
            <input id="upload-file" name="file" type="file" required className={`${inputCls} file:mr-3 file:rounded file:border-0 file:bg-line file:px-3 file:py-1.5 file:text-sm`} />
            <p className="mt-1.5 text-xs text-graphite">Up to 4 MB. PDF, images, Office documents, text or ZIP.</p>
          </div>
          {!asClient && hasClient && (
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" name="visibility" value="CLIENT" className="size-5 accent-[#111111]" />
              Share with the client
            </label>
          )}
          {asClient && <p className="text-xs text-graphite">Files you upload are shared with the Z.Dev team.</p>}
        </ActionForm>
      )}
    </Panel>
  );
}
