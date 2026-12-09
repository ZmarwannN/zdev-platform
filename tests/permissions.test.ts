import { describe, expect, it } from "vitest";
import { NEVER_FOR_CLIENTS, OWNER_ONLY, PERMISSIONS, resolvePermissions } from "@/lib/auth/permissions";

const roles = ["OWNER", "PROJECT_MANAGER", "DEVELOPER", "CLIENT"] as const;

describe("role-permission matrix", () => {
  it("gives the owner every internal permission", () => {
    const owner = resolvePermissions("OWNER");
    for (const p of PERMISSIONS) if (p !== "client_portal.access") expect(owner.has(p), p).toBe(true);
  });

  it("keeps owner-only permissions with the owner", () => {
    for (const role of roles.filter((r) => r !== "OWNER")) {
      const perms = resolvePermissions(role);
      for (const p of OWNER_ONLY) expect(perms.has(p), `${role} ${p}`).toBe(false);
    }
  });

  it("matches the blueprint for project managers", () => {
    const pm = resolvePermissions("PROJECT_MANAGER");
    expect(pm.has("projects.manage_assigned")).toBe(true);
    expect(pm.has("tasks.manage_assigned")).toBe(true);
    expect(pm.has("projects.manage_all")).toBe(false);
    expect(pm.has("content.manage")).toBe(false);
    expect(pm.has("finance.view_assigned")).toBe(false); // only when the owner grants it
  });

  it("limits developers to assigned work", () => {
    const dev = resolvePermissions("DEVELOPER");
    expect([...dev].sort()).toEqual(["files.upload_assigned", "messages.internal", "projects.view_assigned", "tasks.update_own"]);
  });

  it("gives clients only the client portal", () => {
    expect([...resolvePermissions("CLIENT")]).toEqual(["client_portal.access"]);
  });
});

describe("per-user overrides", () => {
  it("lets the owner grant a PM extra, non-owner permissions", () => {
    const pm = resolvePermissions("PROJECT_MANAGER", [
      { permission: "clients.create", granted: true },
      { permission: "finance.view_assigned", granted: true },
    ]);
    expect(pm.has("clients.create")).toBe(true);
    expect(pm.has("finance.view_assigned")).toBe(true);
  });

  it("revokes a default permission", () => {
    const dev = resolvePermissions("DEVELOPER", [{ permission: "files.upload_assigned", granted: false }]);
    expect(dev.has("files.upload_assigned")).toBe(false);
  });

  it("never grants owner-only permissions through an override", () => {
    const pm = resolvePermissions("PROJECT_MANAGER", [...OWNER_ONLY].map((p) => ({ permission: p, granted: true })));
    for (const p of OWNER_ONLY) expect(pm.has(p)).toBe(false);
  });

  it("never grants internal permissions to a client", () => {
    const client = resolvePermissions("CLIENT", [...NEVER_FOR_CLIENTS].map((p) => ({ permission: p, granted: true })));
    expect([...client]).toEqual(["client_portal.access"]);
  });

  it("cannot remove permissions from the owner", () => {
    const owner = resolvePermissions("OWNER", [{ permission: "audit.view", granted: false }]);
    expect(owner.has("audit.view")).toBe(true);
  });

  it("ignores unknown permission names", () => {
    const dev = resolvePermissions("DEVELOPER", [{ permission: "root.everything", granted: true }]);
    expect(dev.has("root.everything" as never)).toBe(false);
  });
});
