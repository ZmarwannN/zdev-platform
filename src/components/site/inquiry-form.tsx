"use client";

import { useActionState } from "react";
import { submitInquiry } from "@/app/(site)/contact/actions";
import { Button } from "@/components/ui";
import { BUDGETS, PROJECT_TYPES, TIMELINES, type InquiryState } from "@/lib/inquiry";

const field =
  "mt-2 block min-h-11 w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 text-base outline-none transition focus:border-ink focus:ring-2 focus:ring-signal/40 aria-[invalid=true]:border-signal-ink";
const label = "text-sm font-semibold";

export function InquiryForm({ defaultProjectType, serviceSlug }: { defaultProjectType?: string; serviceSlug?: string }) {
  const [state, action, pending] = useActionState<InquiryState, FormData>(submitInquiry, { status: "idle" });
  const errs = state.status === "error" ? (state.fieldErrors ?? {}) : {};
  const err = (k: keyof typeof errs) =>
    errs[k]?.[0] ? (
      <p id={`${k}-error`} className="mt-1.5 text-sm text-signal-ink">
        {errs[k]?.[0]}
      </p>
    ) : null;
  const a11y = (k: keyof typeof errs) => ({
    "aria-invalid": errs[k] ? true : undefined,
    "aria-describedby": errs[k] ? `${k}-error` : undefined,
  });

  if (state.status === "success") {
    return (
      <div role="status" className="rounded-card border border-line bg-surface p-8">
        <div className="h-1 w-10 bg-signal" />
        <h2 className="mt-5 font-display text-2xl font-extrabold">Thanks, your inquiry is in.</h2>
        <p className="mt-3 text-graphite">We read every message and will get back to you by email.</p>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="grid gap-5 rounded-card border border-line bg-surface p-6 sm:grid-cols-2 sm:p-8">
      {serviceSlug && <input type="hidden" name="serviceSlug" value={serviceSlug} />}
      <div className="hidden" aria-hidden="true">
        <label>
          Website <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div>
        <label htmlFor="name" className={label}>Name</label>
        <input id="name" name="name" autoComplete="name" required className={field} {...a11y("name")} />
        {err("name")}
      </div>
      <div>
        <label htmlFor="email" className={label}>Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className={field} {...a11y("email")} />
        {err("email")}
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="company" className={label}>
          Company <span className="font-normal text-graphite">(optional)</span>
        </label>
        <input id="company" name="company" autoComplete="organization" className={field} />
      </div>
      <div>
        <label htmlFor="projectType" className={label}>Project type</label>
        <select id="projectType" name="projectType" defaultValue={defaultProjectType ?? ""} className={field} {...a11y("projectType")}>
          <option value="" disabled>Choose one</option>
          {PROJECT_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        {err("projectType")}
      </div>
      <div>
        <label htmlFor="budget" className={label}>Budget (USD)</label>
        <select id="budget" name="budget" defaultValue="" className={field} {...a11y("budget")}>
          <option value="" disabled>Choose a range</option>
          {BUDGETS.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        {err("budget")}
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="timeline" className={label}>
          Timeline <span className="font-normal text-graphite">(optional)</span>
        </label>
        <select id="timeline" name="timeline" defaultValue="" className={field}>
          <option value="">No preference</option>
          {TIMELINES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="message" className={label}>What do you want to build?</label>
        <textarea id="message" name="message" rows={6} required className={`${field} resize-y`} {...a11y("message")} />
        {err("message")}
      </div>
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send inquiry"}
        </Button>
        {state.status === "error" && (
          <p role="alert" className="text-sm text-signal-ink">
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
