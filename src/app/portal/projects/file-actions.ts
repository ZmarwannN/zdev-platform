"use server";

import { refresh } from "next/cache";
import { audit } from "@/lib/audit";
import { AuthorizationError, authorize } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { checkUpload } from "@/lib/files/policy";
import { storeFile } from "@/lib/files/storage";
import { fail, type FormState, ok } from "@/lib/form-state";
import { clientContactIds, notify, projectLeadIds } from "@/lib/notify";
import { loadProjectAccess } from "@/lib/projects/load";
import { requestMeta } from "@/lib/request";

/**
 * Upload a file to a project. Team members need files.upload_assigned (or to
 * manage the project) and choose who sees it; clients' uploads are always
 * shared with the team and their own company.
 */
export async function uploadProjectFile(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize();
  const loaded = await loadProjectAccess(me, projectId);
  if (!loaded) throw new AuthorizationError();
  const { access, project } = loaded;
  const canUpload = access.asClient || access.manage || me.permissions.has("files.upload_assigned");
  if (!canUpload) throw new AuthorizationError();

  const file = formData.get("file");
  if (!(file instanceof File)) return fail("Choose a file to upload.");
  const problem = checkUpload(file);
  if (problem) return fail(problem);
  const visibility = access.asClient || formData.get("visibility") === "CLIENT" ? "CLIENT" : "INTERNAL";
  if (visibility === "CLIENT" && !project.organizationId) return fail("This project has no client to share with.");

  const saved = await db.$transaction(async (tx) => {
    const row = await storeFile(tx, { file, uploadedById: me.id, projectId, visibility });
    await audit(tx, { actorId: me.id, action: "file.upload", entityType: "File", entityId: row.id, after: { name: row.name, size: row.size, visibility, projectId }, ip: (await requestMeta()).ip });
    return row;
  });
  const recipients = access.asClient ? await projectLeadIds(db, projectId) : visibility === "CLIENT" ? await clientContactIds(db, project.organizationId) : [];
  await notify(db, recipients, { type: "file.shared", title: `New file on ${project.name}: ${saved.name}`, link: `/portal/projects/${projectId}` }, me.id);
  refresh();
  return ok(visibility === "CLIENT" && !access.asClient ? "Uploaded and shared with the client." : "Uploaded.");
}

/** Removes a file. The uploader or someone who manages the project may do it. */
export async function deleteProjectFile(fileId: string) {
  const me = await authorize();
  if (!/^[0-9a-f-]{36}$/i.test(fileId)) throw new AuthorizationError();
  const file = await db.file.findUnique({ where: { id: fileId }, include: { deliverables: { select: { id: true } } } });
  if (!file?.projectId) throw new AuthorizationError();
  const loaded = await loadProjectAccess(me, file.projectId);
  if (!loaded) throw new AuthorizationError();
  const { access } = loaded;
  const mine = file.uploadedById === me.id && (!access.asClient || file.visibility === "CLIENT");
  if (!mine && !(access.manage && !access.asClient)) throw new AuthorizationError();
  await db.$transaction(async (tx) => {
    await tx.deliverable.updateMany({ where: { fileId }, data: { fileId: null } });
    await tx.file.delete({ where: { id: fileId } });
    await audit(tx, { actorId: me.id, action: "file.delete", entityType: "File", entityId: fileId, before: { name: file.name, projectId: file.projectId }, ip: (await requestMeta()).ip });
  });
  refresh();
}
