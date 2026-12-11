"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/form-status";
import { Button } from "@/components/ui";
import type { FormState } from "@/lib/form-state";
import { authField } from "./auth-frame";

/** New-password form used by invitation and reset links, and after a temporary password. */
export function PasswordForm({
  token,
  action,
  username,
  submitLabel,
}: {
  token?: string;
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  username: string;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" } as FormState);
  return (
    <form action={formAction} className="space-y-5">
      {token && <input type="hidden" name="token" value={token} />}
      {/* Lets password managers save the new password against the right account. */}
      <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
      <div>
        <label htmlFor="password" className="text-sm font-semibold">New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required className={authField} aria-describedby="pw-hint" />
        <p id="pw-hint" className="mt-1.5 text-xs text-graphite">At least 12 characters. A short phrase of unrelated words works well.</p>
      </div>
      <div>
        <label htmlFor="confirm" className="text-sm font-semibold">Confirm password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className={authField} />
      </div>
      <FormMessage state={state} />
      <Button type="submit" variant="dark" disabled={pending} className="w-full">
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
