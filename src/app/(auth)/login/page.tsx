import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CHOOSE_PASSWORD_PATH, getSessionUser } from "@/lib/auth/dal";
import { AuthFrame } from "../auth-frame";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

type Search = Promise<{ next?: string; reset?: string }>;

async function Gate({ searchParams }: { searchParams: Search }) {
  const user = await getSessionUser();
  if (user) redirect(user.mustChangePassword ? CHOOSE_PASSWORD_PATH : "/portal");
  const { next, reset } = await searchParams;
  return (
    <>
      {reset === "1" && (
        <p role="status" className="mb-5 rounded-lg border border-good/25 bg-good-soft px-3.5 py-2.5 text-sm text-good">
          Password changed. Sign in with your new password.
        </p>
      )}
      <LoginForm next={next} />
    </>
  );
}

export default function LoginPage({ searchParams }: { searchParams: Search }) {
  return (
    <AuthFrame
      title="Sign in"
      intro="Use the account Z.Dev created for you."
      footer={
        <Link href="/forgot-password" className="font-semibold text-ink underline underline-offset-4">
          Forgot your password?
        </Link>
      }
    >
      <Suspense fallback={<div className="h-64" />}>
        <Gate searchParams={searchParams} />
      </Suspense>
    </AuthFrame>
  );
}
