"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/form-status";
import { Button } from "@/components/ui";
import { requestPasswordReset } from "@/lib/auth/account-actions";
import type { FormState } from "@/lib/form-state";
import { authField } from "../auth-frame";

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, { status: "idle" } as FormState);
  return (
    <form action={action} className="space-y-5">
      <div>
        <label htmlFor="email" className="text-sm font-semibold">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className={authField} />
      </div>
      <FormMessage state={state} />
      <Button type="submit" variant="dark" disabled={pending} className="w-full">
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}
