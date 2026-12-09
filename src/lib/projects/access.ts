import type { Prisma } from "@/generated/prisma/client";
import type { Role } from "@/generated/prisma/enums";
import type { Permission } from "@/lib/auth/permissions";

// Who may see and change which project. Every project page and action goes
// through these rules; pages also scope their queries with projectScope().

export type Actor = {
  id: string;
  role: Role;
  permissions: Set<Permission>;
  /** The client's company, for client accounts. */
  organizationId?: string | null;
};

export type ProjectRef = {
  managerId: string | null;
  organizationId: string | null;
  archivedAt?: Date | null;
  memberIds: string[];
};

export type ProjectAccess = {
  view: boolean;
  /** Client view: milestones, deliverables, updates and change requests only. */
  asClient: boolean;
  /** Edit details, status, team, milestones, deliverables, updates. */
  manage: boolean;
  /** Create, assign and edit any task on the project. */
  manageTasks: boolean;
  /** Archive the project (owner). */
  archive: boolean;
};

const NONE: ProjectAccess = { view: false, asClient: false, manage: false, manageTasks: false, archive: false };

export function projectAccess(u: Actor, p: ProjectRef): ProjectAccess {
  const has = (perm: Permission) => u.permissions.has(perm);

  if (u.role === "CLIENT") {
    const own = has("client_portal.access") && !!u.organizationId && p.organizationId === u.organizationId && !p.archivedAt;
    return own ? { ...NONE, view: true, asClient: true } : NONE;
  }

  if (has("projects.manage_all")) {
    return { view: true, asClient: false, manage: true, manageTasks: true, archive: has("projects.delete") };
  }
  const assigned = p.managerId === u.id || p.memberIds.includes(u.id);
  if (!assigned || p.archivedAt) return NONE;
  const view = has("projects.view_assigned") || has("projects.manage_assigned");
  const manage = has("projects.manage_assigned");
  return { view, asClient: false, manage, manageTasks: manage || has("tasks.manage_assigned"), archive: false };
}

/** Prisma filter for the projects a user may list. Mirrors projectAccess().view. */
export function projectScope(u: Actor): Prisma.ProjectWhereInput {
  if (u.role === "CLIENT") {
    if (!u.permissions.has("client_portal.access") || !u.organizationId) return { id: { in: [] } };
    return { organizationId: u.organizationId, archivedAt: null };
  }
  if (u.permissions.has("projects.manage_all")) return {};
  if (!u.permissions.has("projects.view_assigned") && !u.permissions.has("projects.manage_assigned")) return { id: { in: [] } };
  return { archivedAt: null, OR: [{ managerId: u.id }, { members: { some: { userId: u.id } } }] };
}

/** May this user change this task? Assignees may move their own tasks along. */
export function canUpdateTask(u: Actor, access: ProjectAccess, task: { assigneeId: string | null }) {
  if (!access.view || access.asClient) return false;
  if (access.manageTasks) return true;
  return task.assigneeId === u.id && u.permissions.has("tasks.update_own");
}
