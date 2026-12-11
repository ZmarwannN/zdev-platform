import type { Role } from "@/generated/prisma/enums";

/**
 * Every capability in the platform. Server code checks these, never roles
 * directly, so the owner can grant or revoke single permissions per user.
 * Mirrors the role-permission matrix in the blueprint.
 */
export const PERMISSIONS = [
  "dashboard.company", // company-wide KPIs on the dashboard
  "settings.manage", // company settings, contact details
  "permissions.manage", // roles and per-user permission overrides
  "audit.view",
  "employees.manage", // create, deactivate employee accounts, set temporary passwords
  "clients.manage", // full client account management
  "clients.create", // create clients (PMs, when granted)
  "projects.create",
  "projects.delete",
  "projects.manage_all",
  "projects.manage_assigned",
  "projects.view_assigned",
  "tasks.manage_assigned", // create and assign tasks on assigned projects
  "tasks.update_own",
  "files.upload_assigned",
  "messages.internal",
  "finance.manage", // invoices, payments, expenses, budgets, rates
  "finance.view_assigned", // invoices on assigned projects
  "content.manage", // public website content and portfolio
  "inquiries.manage",
  "reports.company",
  "reports.assigned",
  "team.view_assigned", // profiles and workload of people on assigned projects
  "client_portal.access", // the client-facing portal
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL = new Set<Permission>(PERMISSIONS.filter((p) => p !== "client_portal.access"));

export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  OWNER: ALL,
  PROJECT_MANAGER: new Set<Permission>([
    "projects.manage_assigned",
    "projects.view_assigned",
    "tasks.manage_assigned",
    "tasks.update_own",
    "files.upload_assigned",
    "messages.internal",
    "reports.assigned",
    "team.view_assigned",
  ]),
  DEVELOPER: new Set<Permission>([
    "projects.view_assigned",
    "tasks.update_own",
    "files.upload_assigned",
    "messages.internal",
  ]),
  CLIENT: new Set<Permission>(["client_portal.access"]),
};

/** Permissions a client account can never receive, even through an override. */
export const NEVER_FOR_CLIENTS: ReadonlySet<Permission> = new Set(
  PERMISSIONS.filter((p) => p !== "client_portal.access"),
);

/** Permissions only the owner may hold; overrides cannot grant them to others. */
export const OWNER_ONLY: ReadonlySet<Permission> = new Set<Permission>([
  "settings.manage",
  "permissions.manage",
  "audit.view",
  "employees.manage",
  "projects.delete",
  "finance.manage",
]);

export type Override = { permission: string; granted: boolean };

export function isPermission(p: string): p is Permission {
  return (PERMISSIONS as readonly string[]).includes(p);
}

/** Effective permissions = role defaults, then per-user overrides, within hard limits. */
export function resolvePermissions(role: Role, overrides: Override[] = []): Set<Permission> {
  const effective = new Set(ROLE_PERMISSIONS[role]);
  if (role === "OWNER") return effective; // the owner can never lose access
  for (const o of overrides) {
    if (!isPermission(o.permission)) continue;
    if (o.granted) {
      if (OWNER_ONLY.has(o.permission)) continue;
      if (role === "CLIENT" && NEVER_FOR_CLIENTS.has(o.permission)) continue;
      if (role !== "CLIENT" && o.permission === "client_portal.access") continue;
      effective.add(o.permission);
    } else {
      effective.delete(o.permission);
    }
  }
  return effective;
}

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Owner",
  PROJECT_MANAGER: "Project manager",
  DEVELOPER: "Developer",
  CLIENT: "Client",
};

/** The permission needed to manage another person's account, by their role. The owner's account is managed by no one else. */
export function managePermissionFor(role: Role): Permission | null {
  if (role === "OWNER") return null;
  return role === "CLIENT" ? "clients.manage" : "employees.manage";
}

/** Permissions the owner may grant or revoke per user for a role (staff only). */
export function overridablePermissions(role: Role): Permission[] {
  if (role === "OWNER" || role === "CLIENT") return [];
  return PERMISSIONS.filter((p) => !OWNER_ONLY.has(p) && p !== "client_portal.access");
}

export const PERMISSION_LABELS: Record<Permission, string> = {
  "dashboard.company": "See company-wide numbers on the dashboard",
  "settings.manage": "Manage company settings",
  "permissions.manage": "Manage permissions",
  "audit.view": "View the audit log",
  "employees.manage": "Manage employee accounts",
  "clients.manage": "Manage client accounts and companies",
  "clients.create": "Add new clients",
  "projects.create": "Create projects",
  "projects.delete": "Delete projects",
  "projects.manage_all": "Manage all projects",
  "projects.manage_assigned": "Manage assigned projects",
  "projects.view_assigned": "View assigned projects",
  "tasks.manage_assigned": "Create and assign tasks on assigned projects",
  "tasks.update_own": "Update own tasks",
  "files.upload_assigned": "Upload files to assigned projects",
  "messages.internal": "Internal messages",
  "finance.manage": "Manage finance",
  "finance.view_assigned": "View invoices on assigned projects",
  "content.manage": "Edit the public website",
  "inquiries.manage": "Handle website inquiries",
  "reports.company": "Company reports",
  "reports.assigned": "Reports on assigned projects",
  "team.view_assigned": "See teammates on assigned projects",
  "client_portal.access": "Client portal",
};
