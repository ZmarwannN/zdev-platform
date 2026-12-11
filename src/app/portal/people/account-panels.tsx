import { ActionForm } from "@/components/portal/form";
import { Badge, Panel } from "@/components/portal/page";
import type { AccountStatus, Role } from "@/generated/prisma/enums";
import { OWNER_ONLY, overridablePermissions, PERMISSION_LABELS, ROLE_PERMISSIONS } from "@/lib/auth/permissions";
import { TempPasswordField } from "@/components/portal/temp-password";
import { createResetLink, savePermissionOverrides, setAccountActive, setTemporaryPassword } from "./actions";

export const STATUS_BADGE: Record<AccountStatus, { label: string; tone: "good" | "signal" | "neutral" }> = {
  ACTIVE: { label: "Active", tone: "good" },
  INVITED: { label: "Invited", tone: "signal" },
  DEACTIVATED: { label: "Deactivated", tone: "neutral" },
};

export function StatusBadge({ status }: { status: AccountStatus }) {
  return <Badge tone={STATUS_BADGE[status].tone}>{STATUS_BADGE[status].label}</Badge>;
}

type Target = {
  id: string;
  status: AccountStatus;
  lastLoginAt: Date | null;
  createdAt: Date;
  mustChangePassword?: boolean;
  openInviteExpiresAt?: Date | null;
};

const fmt = (d: Date) => d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

/** Invitation, password reset and deactivation controls for one account. */
export function AccountPanel({ user }: { user: Target }) {
  return (
    <Panel title="Account access" actions={<StatusBadge status={user.status} />}>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-graphite">Created</dt>
          <dd>{fmt(user.createdAt)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-graphite">Last sign-in</dt>
          <dd>{user.lastLoginAt ? fmt(user.lastLoginAt) : "Never"}</dd>
        </div>
        {user.status === "ACTIVE" && user.mustChangePassword && (
          <div className="flex justify-between gap-3">
            <dt className="text-graphite">Password</dt>
            <dd className="text-signal-ink">Temporary, not changed yet</dd>
          </div>
        )}
        {user.status === "INVITED" && (
          <div className="flex justify-between gap-3">
            <dt className="text-graphite">Invite link</dt>
            <dd>
              {user.openInviteExpiresAt
                ? user.openInviteExpiresAt > new Date()
                  ? `Expires ${fmt(user.openInviteExpiresAt)}`
                  : "Expired"
                : "None open"}
            </dd>
          </div>
        )}
      </dl>
      <div className="mt-5 space-y-4 border-t border-line pt-5">
        {user.status === "INVITED" && (
          <ActionForm action={setTemporaryPassword.bind(null, user.id)} submitLabel="Set temporary password" variant="dark">
            <p className="text-sm text-graphite">This account hasn&apos;t signed in yet. Give it a temporary password to share with them. Any earlier invite link stops working.</p>
            <TempPasswordField idPrefix={`tp-${user.id}`} />
          </ActionForm>
        )}
        {user.status === "ACTIVE" && (
          <details className="rounded-lg border border-line p-4">
            <summary className="cursor-pointer text-sm font-semibold">Set a new temporary password</summary>
            <ActionForm action={setTemporaryPassword.bind(null, user.id)} submitLabel="Set temporary password" variant="outline" className="mt-4">
              <p className="text-sm text-graphite">For someone who is locked out. Signs them out everywhere; they choose their own password at the next sign-in.</p>
              <TempPasswordField idPrefix={`tp-${user.id}`} />
            </ActionForm>
          </details>
        )}
        {user.status === "ACTIVE" && (
          <ActionForm action={createResetLink.bind(null, user.id)} submitLabel="Create password reset link" variant="outline">
            <p className="text-sm text-graphite">Or a one-hour link to choose a new password. Their current password keeps working until they use it.</p>
          </ActionForm>
        )}
        {user.status === "DEACTIVATED" ? (
          <ActionForm action={setAccountActive.bind(null, user.id, true)} submitLabel="Reactivate account" variant="dark">
            <p className="text-sm text-graphite">Restores access with the same Z.Dev ID.</p>
          </ActionForm>
        ) : (
          <details className="rounded-lg border border-line p-4">
            <summary className="cursor-pointer text-sm font-semibold text-signal-ink">Deactivate account</summary>
            <ActionForm action={setAccountActive.bind(null, user.id, false)} submitLabel="Deactivate" variant="outline" className="mt-4">
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" name="confirm" className="mt-0.5 size-5 accent-signal-ink" />
                <span>Sign them out everywhere and block sign-in. Their records and Z.Dev ID are kept, and the ID is never given to anyone else.</span>
              </label>
            </ActionForm>
          </details>
        )}
      </div>
    </Panel>
  );
}

/** Per-user exceptions to the role's default permissions. Owner only. */
export function PermissionsPanel({ user }: { user: { id: string; role: Role; overrides: { permission: string; granted: boolean }[] } }) {
  const perms = overridablePermissions(user.role);
  if (!perms.length) return null;
  const defaults = ROLE_PERMISSIONS[user.role];
  const override = new Map(user.overrides.map((o) => [o.permission, o.granted]));
  return (
    <Panel title="Permissions">
      <p className="text-sm text-graphite">
        Start from the role defaults and add exceptions. Owner-only powers (settings, permissions, audit log, employees, finance, deleting projects) can&apos;t be granted.
      </p>
      <ActionForm action={savePermissionOverrides.bind(null, user.id)} submitLabel="Save permissions" className="mt-4">
        <ul className="divide-y divide-line rounded-lg border border-line">
          {perms.map((p) => {
            const isDefault = defaults.has(p);
            const o = override.get(p);
            const value = o === true ? "grant" : o === false ? "revoke" : "default";
            const effective = o ?? isDefault;
            return (
              <li key={p} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                <span className="min-w-0 text-sm">
                  <span className="font-medium">{PERMISSION_LABELS[p]}</span>
                  <span className={`ml-2 text-xs ${effective ? "text-good" : "text-graphite"}`}>{effective ? "On" : "Off"}</span>
                </span>
                <select
                  name={`perm:${p}`}
                  defaultValue={value}
                  aria-label={PERMISSION_LABELS[p]}
                  className="min-h-10 rounded-lg border border-line-strong bg-surface px-2.5 text-sm"
                >
                  <option value="default">Role default ({isDefault ? "on" : "off"})</option>
                  {isDefault ? <option value="revoke">Turn off for this person</option> : <option value="grant">Turn on for this person</option>}
                </select>
              </li>
            );
          })}
        </ul>
      </ActionForm>
      <p className="mt-3 text-xs text-graphite">Changes apply on their next page load. {OWNER_ONLY.size} owner-only permissions are hidden.</p>
    </Panel>
  );
}
