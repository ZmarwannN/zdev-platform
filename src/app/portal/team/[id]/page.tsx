import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/portal/form";
import { PageBody, PageHeader, Panel } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { AccountPanel, PermissionsPanel } from "../../people/account-panels";
import { updateEmployee } from "../../people/actions";
import { EmployeeFields } from "../../people/employee-fields";

export default async function EmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("employees.manage");
  const { id } = await params;
  const u = /^[0-9a-f-]{36}$/i.test(id)
    ? await db.user.findUnique({
        where: { id },
        include: {
          employeeProfile: true,
          permissionOverrides: { select: { permission: true, granted: true } },
          invitations: { where: { acceptedAt: null, revokedAt: null }, orderBy: { createdAt: "desc" }, take: 1 },
        },
      })
    : null;
  if (!u || u.role === "CLIENT" || u.role === "OWNER" || u.id === me.id) notFound();
  const p = u.employeeProfile;
  return (
    <PageBody>
      <Link href="/portal/team" className="text-sm font-medium text-graphite hover:text-ink">← Team</Link>
      <div className="mt-4">
        <PageHeader
          eyebrow={u.publicId}
          title={u.name}
          description={`${ROLE_LABELS[u.role]} · ${u.email}`}
        />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <Panel title="Profile">
            <ActionForm action={updateEmployee.bind(null, u.id)}>
              <EmployeeFields p={{ ...p, name: u.name, role: u.role }} />
            </ActionForm>
          </Panel>
          {me.permissions.has("permissions.manage") && (
            <PermissionsPanel user={{ id: u.id, role: u.role, overrides: u.permissionOverrides }} />
          )}
        </div>
        <div className="space-y-6">
          <AccountPanel user={{ ...u, openInviteExpiresAt: u.invitations[0]?.expiresAt }} />
          <Panel title="Sign-in">
            <p className="text-sm text-graphite">
              They sign in with <span className="font-mono text-ink">{u.publicId}</span> or their email. The ID is an identifier, not a password.
            </p>
          </Panel>
        </div>
      </div>
    </PageBody>
  );
}
