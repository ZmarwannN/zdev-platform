import type { Metadata } from "next";
import Link from "next/link";
import { AuthFrame } from "../auth-frame";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthFrame
      title="Forgot your password?"
      intro="Enter the email on your Z.Dev account and we'll send a link to choose a new password."
      footer={
        <>
          No email after a few minutes? Ask your Z.Dev contact for a reset link.{" "}
          <Link href="/login" className="block pt-3 font-semibold text-ink underline underline-offset-4">Back to sign in</Link>
        </>
      }
    >
      <ForgotForm />
    </AuthFrame>
  );
}
