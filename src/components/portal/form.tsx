"use client";

import { type ReactNode, useActionState } from "react";
import { FormMessage } from "@/components/form-status";
import { Button } from "@/components/ui";
import { OneTimeLink } from "./one-time-link";
import { CredentialsCard } from "./temp-password";
import type { FormState } from "@/lib/form-state";

export type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;

/** A form bound to a server action, with pending state and a result message. */
export function ActionForm({
  action,
  children,
  submitLabel = "Save changes",
  className = "",
  variant = "dark",
}: {
  action: FormAction;
  children: ReactNode;
  submitLabel?: string;
  className?: string;
  variant?: "dark" | "primary" | "outline";
}) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" } as FormState);
  return (
    <form action={formAction} className={`space-y-5 ${className}`}>
      {children}
      <FormMessage state={state} />
      {state.status === "success" && state.link && <OneTimeLink link={state.link} />}
      {state.status === "success" && state.credentials && <CredentialsCard credentials={state.credentials} />}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant={variant} disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
