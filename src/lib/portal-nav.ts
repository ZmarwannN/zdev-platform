import type { IconName } from "@/components/portal/icons";
import type { CurrentUser } from "@/lib/auth/dal";
import type { Permission } from "@/lib/auth/permissions";

export type NavItem = { href: string; label: string; icon: IconName; soon?: string; count?: number };
export type NavGroup = { label: string; items: NavItem[] };

type Def = NavItem & { permission?: Permission; anyOf?: Permission[]; /** Hidden for people who have this one (they get a fuller page instead). */ unless?: Permission };

const groups: { label: string; items: Def[] }[] = [
  {
    label: "Overview",
    items: [
      { href: "/portal", label: "Dashboard", icon: "dashboard" },
      { href: "/portal/notifications", label: "Notifications", icon: "bell" },
    ],
  },
  {
    label: "Work",
    items: [
      { href: "/portal/projects", label: "Projects", icon: "projects", anyOf: ["projects.manage_all", "projects.view_assigned", "projects.manage_assigned", "client_portal.access"] },
      { href: "/portal/tasks", label: "My tasks", icon: "tasks", anyOf: ["tasks.update_own"] },
      { href: "/portal/invoices", label: "Invoices", icon: "invoice", anyOf: ["client_portal.access", "finance.view_assigned"], unless: "finance.manage" },
    ],
  },
  {
    label: "People",
    items: [
      { href: "/portal/team", label: "Team", icon: "team", permission: "employees.manage" },
      { href: "/portal/clients", label: "Clients", icon: "clients", anyOf: ["clients.manage", "clients.create"] },
    ],
  },
  {
    label: "Business",
    items: [
      { href: "/portal/inquiries", label: "Inquiries", icon: "inbox", permission: "inquiries.manage" },
      { href: "/portal/finance", label: "Finance", icon: "finance", permission: "finance.manage" },
      { href: "/portal/reports", label: "Reports", icon: "reports", anyOf: ["reports.company", "reports.assigned"] },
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

export function buildNav(user: Pick<CurrentUser, "permissions">, counts: Record<string, number> = {}): NavGroup[] {
  const allowed = (i: Def) =>
    (!i.permission || user.permissions.has(i.permission)) &&
    (!i.anyOf || i.anyOf.some((p) => user.permissions.has(p))) &&
    (!i.unless || !user.permissions.has(i.unless));
  return groups
    .map((g) => ({
      label: g.label,
      items: g.items.filter(allowed).map(({ href, label, icon, soon }) => ({ href, label, icon, soon, count: counts[href] || undefined })),
    }))
    .filter((g) => g.items.length > 0);
}
