import type { Metadata } from "next";
import { Suspense } from "react";
import { findInvitation } from "@/lib/accounts/tokens-store";
import { acceptInvite } from "@/lib/auth/account-actions";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { connection } from "next/server";
import { AuthFrame, LinkProblem } from "../../auth-frame";
import { PasswordForm } from "../../password-form";

export const metadata: Metadata = { title: "Accept invitation", robots: { index: false }, referrer: "no-referrer" };

const PROBLEM = {
  invalid: "This invitation link isn't valid any more. Ask your Z.Dev contact to send a new one.",
  expired: "This invitation has expired. Ask your Z.Dev contact to send a new one.",
  used: "This invitation has already been used. Sign in with your email or Z.Dev ID.",
} as const;

async function Invite({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const found = await findInvitation(db, token);
  if (!found.ok) return <LinkProblem message={PROBLEM[found.reason]} />;
  const { user } = found;
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-3 rounded-card border border-line bg-surface p-4 text-sm">
        <div className="col-span-2">
          <dt className="text-xs text-graphite">Name</dt>
          <dd className="font-semibold">{user.name}</dd>
        </div>
        <div>
          <dt className="text-xs text-graphite">Your Z.Dev ID</dt>
          <dd className="font-mono font-semibold" data-testid="invite-public-id">{user.publicId}</dd>
        </div>
        <div>
          <dt className="text-xs text-graphite">Role</dt>
          <dd className="font-semibold">{ROLE_LABELS[user.role]}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-xs text-graphite">Email</dt>
          <dd className="break-all font-semibold">{user.email}</dd>
        </div>
      </dl>
      <PasswordForm token={token} action={acceptInvite} username={user.email} submitLabel="Set password and sign in" />
    </div>
  );
}

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <AuthFrame
      title="Set up your account"
      intro="Choose a password. You'll sign in with your email or Z.Dev ID. Your ID is not a password, so it's fine to share it with the team."
    >
      <Suspense fallback={<div className="h-80" />}>
        <Invite params={params} />
      </Suspense>
    </AuthFrame>
  );
}
