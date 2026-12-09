import { TextField } from "@/components/portal/fields";
import { ActionForm } from "@/components/portal/form";
import { PageBody, PageHeader, Panel } from "@/components/portal/page";
import { Button } from "@/components/ui";
import { changePassword, signOutEverywhere } from "@/lib/auth/actions";
import { requireUser } from "@/lib/auth/dal";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";

export const metadata = { title: "My account" };

export default async function AccountPage() {
  const me = await requireUser();
  const sessions = await db.session.findMany({
    where: { userId: me.id, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  return (
    <PageBody>
      <PageHeader title="My account" />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Profile">
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-xs text-graphite">Name</dt><dd className="font-medium">{me.name}</dd></div>
            <div><dt className="text-xs text-graphite">Z.Dev ID</dt><dd className="font-mono">{me.publicId}</dd></div>
            <div><dt className="text-xs text-graphite">Email</dt><dd className="break-all font-medium">{me.email}</dd></div>
            <div><dt className="text-xs text-graphite">Role</dt><dd className="font-medium">{ROLE_LABELS[me.role]}</dd></div>
          </dl>
        </Panel>
        <Panel title="Change password">
          <ActionForm action={changePassword} submitLabel="Change password">
            <TextField name="current" label="Current password" type="password" required />
            <TextField name="password" label="New password" type="password" required hint="At least 12 characters. Checked against known breached passwords." />
            <TextField name="confirm" label="Repeat new password" type="password" required />
          </ActionForm>
        </Panel>
        <Panel title={`Active sessions (${sessions.length})`} className="lg:col-span-2">
          <ul className="divide-y divide-line text-sm">
            {sessions.map((s) => (
              <li key={s.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                <span className="max-w-xl truncate">
                  {s.userAgent ?? "Unknown device"} {s.id === me.sessionId && <strong className="text-signal-ink">· this device</strong>}
                </span>
                <span className="text-graphite">Signed in {s.createdAt.toLocaleString("en-GB")}</span>
              </li>
            ))}
          </ul>
          <form action={signOutEverywhere} className="mt-4">
            <Button type="submit" variant="outline">Sign out on all devices</Button>
          </form>
        </Panel>
      </div>
    </PageBody>
  );
}
