import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { findPasswordReset } from "@/lib/accounts/tokens-store";
import { resetPassword } from "@/lib/auth/account-actions";
import { db } from "@/lib/db";
import { AuthFrame, LinkProblem } from "../../auth-frame";
import { PasswordForm } from "../../password-form";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

async function Reset({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const found = await findPasswordReset(db, token);
  if (!found.ok)
    return (
      <LinkProblem
        message={found.reason === "expired" ? "This reset link has expired. Request a new one." : "This reset link isn't valid any more. Request a new one."}
      />
    );
  return (
    <div className="space-y-6">
      <p className="text-sm">
        Resetting the password for <strong className="break-all">{found.user.email}</strong>. You&apos;ll be signed out on every device.
      </p>
      <PasswordForm token={token} action={resetPassword} username={found.user.email} submitLabel="Save new password" />
    </div>
  );
}

export default function ResetPasswordPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <AuthFrame title="Choose a new password" footer={<Link href="/forgot-password" className="underline underline-offset-4">Request a new link</Link>}>
      <Suspense fallback={<div className="h-64" />}>
        <Reset params={params} />
      </Suspense>
    </AuthFrame>
  );
}
