import "server-only";
import { cache } from "react";
import type { CurrentUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { type Actor, projectAccess } from "./access";

const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

/** The user plus, for clients, their company. Deduplicated per request. */
export const getActor = cache(async (user: CurrentUser): Promise<Actor> => {
  if (user.role !== "CLIENT") return user;
  const contact = await db.clientContact.findUnique({ where: { userId: user.id }, select: { organizationId: true } });
  return { ...user, organizationId: contact?.organizationId ?? null };
});

/** Loads a project with the caller's access, or null when it doesn't exist or they may not see it. */
export async function loadProjectAccess(user: CurrentUser, projectId: string) {
  if (!isUuid(projectId)) return null;
  const project = await db.project.findUnique({
    where: { id: projectId },
    include: { members: { select: { userId: true } } },
  });
  if (!project) return null;
  const actor = await getActor(user);
  const access = projectAccess(actor, { ...project, memberIds: project.members.map((m) => m.userId) });
  if (!access.view) return null;
  return { project, access, actor };
}
