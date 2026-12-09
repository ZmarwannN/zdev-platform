"use client";

import { useTransition } from "react";

/** A select that saves itself on change (falls back to a Save button without JavaScript). */
export function AutoSubmitSelect({
  action,
  name,
  defaultValue,
  options,
  label,
}: {
  action: (formData: FormData) => Promise<void>;
  name: string;
  defaultValue: string;
  options: { value: string; label: string }[];
  label: string;
}) {
  const [pending, start] = useTransition();
  return (
    <form action={action} className="flex items-center gap-1.5">
      <select
        name={name}
        defaultValue={defaultValue}
        aria-label={label}
        disabled={pending}
        onChange={(e) => {
          const form = e.currentTarget.form;
          if (form) start(() => form.requestSubmit());
        }}
        className="min-h-9 rounded-md border border-line-strong bg-surface px-2 text-sm disabled:opacity-60"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <noscript>
        <button type="submit" className="min-h-9 rounded-md border border-line-strong px-2 text-xs">
          Save
        </button>
      </noscript>
    </form>
  );
}
