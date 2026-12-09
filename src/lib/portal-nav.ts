import type { IconName } from "@/components/portal/icons";
import type { CurrentUser } from "@/lib/auth/dal";
import type { Permission } from "@/lib/auth/permissions";

export type NavItem = { href: string; label: string; icon: IconName; soon?: string };
export type NavGroup = { label: string; items: NavItem[] };

type Def = NavItem & { permission?: Permission; anyOf?: Permission[] };

const groups: { label: string; items: Def[] }[] = [
  { label: "Overview", items: [{ href: "/portal", label: "Dashboard", icon: "dashboard" }] },
  {
    label: "Work",
    items: [
      { href: "/portal/projects", label: "Projects", icon: "projects", anyOf: ["projects.manage_all", "projects.view_assigned"], soon: "Phase 4" },
      { href: "/portal/tasks", label: "My tasks", icon: "tasks", anyOf: ["tasks.update_own"], soon: "Phase 4" },
    ],
  },
  {
    label: "People",
    items: [
      { href: "/portal/team", label: "Team", icon: "team", permission: "employees.manage", soon: "Phase 3" },
      { href: "/portal/clients", label: "Clients", icon: "clients", anyOf: ["clients.manage", "clients.create"], soon: "Phase 3" },
    ],
  },
  {
    label: "Business",
    items: [
      { href: "/portal/inquiries", label: "Inquiries", icon: "inbox", permission: "inquiries.manage" },
      { href: "/portal/finance", label: "Finance", icon: "finance", permission: "finance.manage", soon: "Phase 5" },
    ],
  },
  {
    label: "Website",
    items: [
      { href: "/portal/content/portfolio", label: "Portfolio", icon: "portfolio", permission: "content.manage" },
      { href: "/portal/content/services", label: "Services", icon: "services", permission: "content.manage" },
      { href: "/portal/content/founder", label: "Founder profile", icon: "founder", permission: "content.manage" },
      { href: "/portal/content/testimonials", label: "Testimonials", icon: "quote", permission: "content.manage" },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/portal/settings", label: "Company settings", icon: "settings", permission: "settings.manage" },
      { href: "/portal/audit", label: "Audit log", icon: "audit", permission: "audit.view" },
    ],
  },
];

export function buildNav(user: Pick<CurrentUser, "permissions">): NavGroup[] {
  const allowed = (i: Def) =>
    (!i.permission || user.permissions.has(i.permission)) &&
    (!i.anyOf || i.anyOf.some((p) => user.permissions.has(p)));
  return groups
    .map((g) => ({
      label: g.label,
      items: g.items.filter(allowed).map(({ href, label, icon, soon }) => ({ href, label, icon, soon })),
    }))
    .filter((g) => g.items.length > 0);
}
