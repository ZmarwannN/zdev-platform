import { describe, expect, it } from "vitest";
import type { Role } from "@/generated/prisma/enums";
import { resolvePermissions } from "@/lib/auth/permissions";
import { type Actor, canUpdateTask, projectAccess, projectScope } from "@/lib/projects/access";

const actor = (role: Role, id = `u-${role}`, extra: Partial<Actor> = {}, overrides: { permission: string; granted: boolean }[] = []): Actor => ({
  id,
  role,
  permissions: resolvePermissions(role, overrides),
  ...extra,
});
const project = (p: Partial<{ managerId: string | null; organizationId: string | null; memberIds: string[]; archivedAt: Date | null }> = {}) => ({
  managerId: null,
  organizationId: "org-a",
  memberIds: [],
  archivedAt: null,
  ...p,
});

describe("projectAccess", () => {
  it("owner sees and manages everything, and can archive", () => {
    expect(projectAccess(actor("OWNER"), project())).toEqual({ view: true, asClient: false, manage: true, manageTasks: true, archive: true });
  });

  it("a project manager only reaches projects they lead or are on", () => {
    const pm = actor("PROJECT_MANAGER", "pm");
    expect(projectAccess(pm, project()).view).toBe(false);
    expect(projectAccess(pm, project({ managerId: "pm" }))).toMatchObject({ view: true, manage: true, manageTasks: true, archive: false });
    expect(projectAccess(pm, project({ memberIds: ["pm"] })).manage).toBe(true);
    expect(projectAccess(pm, project({ managerId: "pm", archivedAt: new Date() })).view).toBe(false);
  });

  it("a developer can view assigned projects but not manage them", () => {
    const dev = actor("DEVELOPER", "dev");
    expect(projectAccess(dev, project()).view).toBe(false);
    expect(projectAccess(dev, project({ memberIds: ["dev"] }))).toMatchObject({ view: true, manage: false, manageTasks: false });
  });

  it("a client sees only their own company's projects, in client view", () => {
    const c = actor("CLIENT", "c", { organizationId: "org-a" });
    expect(projectAccess(c, project())).toMatchObject({ view: true, asClient: true, manage: false, manageTasks: false });
    expect(projectAccess(c, project({ organizationId: "org-b" })).view).toBe(false);
    expect(projectAccess(c, project({ organizationId: null })).view).toBe(false);
    expect(projectAccess(actor("CLIENT", "c2", { organizationId: null }), project({ organizationId: null })).view).toBe(false);
    // Being listed as a member gives a client nothing extra.
    expect(projectAccess(c, project({ organizationId: "org-b", memberIds: ["c"] })).view).toBe(false);
  });

  it("revoking project access through an override takes effect", () => {
    const dev = actor("DEVELOPER", "dev", {}, [{ permission: "projects.view_assigned", granted: false }]);
    expect(projectAccess(dev, project({ memberIds: ["dev"] })).view).toBe(false);
  });
});

describe("canUpdateTask", () => {
  it("lets assignees move their own tasks and managers move any", () => {
    const dev = actor("DEVELOPER", "dev");
    const a = projectAccess(dev, project({ memberIds: ["dev"] }));
    expect(canUpdateTask(dev, a, { assigneeId: "dev" })).toBe(true);
    expect(canUpdateTask(dev, a, { assigneeId: "someone-else" })).toBe(false);
    const pm = actor("PROJECT_MANAGER", "pm");
    expect(canUpdateTask(pm, projectAccess(pm, project({ managerId: "pm" })), { assigneeId: "dev" })).toBe(true);
  });
  it("never lets a client change tasks", () => {
    const c = actor("CLIENT", "c", { organizationId: "org-a" });
    expect(canUpdateTask(c, projectAccess(c, project()), { assigneeId: "c" })).toBe(false);
  });
});

describe("projectScope", () => {
  it("matches the access rules", () => {
    expect(projectScope(actor("OWNER"))).toEqual({});
    expect(projectScope(actor("CLIENT", "c", { organizationId: "org-a" }))).toEqual({ organizationId: "org-a", archivedAt: null });
    expect(projectScope(actor("CLIENT", "c", { organizationId: null }))).toEqual({ id: { in: [] } });
    expect(projectScope(actor("DEVELOPER", "dev"))).toEqual({ archivedAt: null, OR: [{ managerId: "dev" }, { members: { some: { userId: "dev" } } }] });
  });
});
