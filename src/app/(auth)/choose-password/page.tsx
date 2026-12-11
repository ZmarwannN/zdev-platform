import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { chooseOwnPassword } from "@/lib/auth/account-actions";
import { getSessionUser } from "@/lib/auth/dal";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { logout } from "@/lib/auth/actions";
import { AuthFrame } from "../auth-frame";
import { PasswordForm } from "../password-form";

export const metadata: Metadata = { title: "Choose your password", robots: { index: false } };

async function Choose() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.mustChangePassword) redirect("/portal");
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-3 rounded-card border border-line bg-surface p-4 text-sm">
        <div className="col-span-2">
          <dt className="text-xs text-graphite">Name</dt>
          <dd className="font-semibold">{user.name}</dd>
        </div>
        <div>
          <dt className="text-xs text-graphite">Your Z.Dev ID</dt>
          <dd className="font-mono font-semibold" data-testid="choose-public-id">{user.publicId}</dd>
        </div>
        <div>
          <dt className="text-xs text-graphite">Role</dt>
          <dd className="font-semibold">{ROLE_LABELS[user.role]}</dd>
        </div>
      </dl>
      <PasswordForm action={chooseOwnPassword} username={user.email} submitLabel="Save password and continue" />
      <form action={logout}>
        <button type="submit" className="text-sm font-semibold text-graphite underline underline-offset-4 hover:text-ink">
          Sign out instead
        </button>
      </form>
    </div>
  );
}

export default function ChoosePasswordPage() {
  return (
    <AuthFrame
      title="Choose your password"
      intro="You signed in with a temporary password from Z.Dev. Replace it with one only you know before you continue."
    >
      <Suspense fallback={<div className="h-80" />}>
        <Choose />
      </Suspense>
    </AuthFrame>
  );
}
