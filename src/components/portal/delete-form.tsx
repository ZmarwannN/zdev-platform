import { ActionForm, type FormAction } from "./form";

export function DeleteForm({ action, what }: { action: FormAction; what: string }) {
  return (
    <details className="rounded-card border border-line bg-surface p-5">
      <summary className="cursor-pointer text-sm font-semibold text-signal-ink">Delete {what}</summary>
      <ActionForm action={action} submitLabel={`Delete ${what}`} variant="outline" className="mt-4">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="confirm" className="mt-0.5 size-5 accent-signal-ink" />
          <span>I understand this permanently removes it from the website. This is recorded in the audit log.</span>
        </label>
      </ActionForm>
    </details>
  );
}
