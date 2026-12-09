"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/form-status";
import { Button } from "@/components/ui";
import { type FormState, login } from "@/lib/auth/actions";

const field =
  "mt-2 block min-h-11 w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 text-base outline-none focus:border-ink focus:ring-2 focus:ring-signal/40";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(login, { status: "idle" });
  return (
    <form action={action} className="space-y-5">
      {next && <input type="hidden" name="next" value={next} />}
      <div>
        <label htmlFor="identifier" className="text-sm font-semibold">
          Email or Z.Dev ID
        </label>
        <input
          id="identifier"
          name="identifier"
          autoComplete="username"
          placeholder="you@company.com or ZDEV-EMP-0001"
          required
          className={field}
        />
      </div>
      <div>
        <label htmlFor="password" className="text-sm font-semibold">
          Password
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={field} />
      </div>
      <FormMessage state={state} />
      <Button type="submit" variant="dark" disabled={pending} className="w-full">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
