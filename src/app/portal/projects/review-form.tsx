import { ActionForm, type FormAction } from "@/components/portal/form";
import { inputCls } from "@/components/portal/fields";

/** Approve, or ask for changes with a note. Used by clients for milestones and deliverables. */
export function ReviewForm({ action, what, id }: { action: FormAction; what: string; id: string }) {
  return (
    <ActionForm action={action} submitLabel="Send decision" className="mt-3 rounded-lg border border-line bg-paper p-4">
      <fieldset>
        <legend className="text-sm font-semibold">Your decision on this {what}</legend>
        <div className="mt-2 flex flex-wrap gap-3">
          <label className="flex min-h-11 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 text-sm">
            <input type="radio" name="decision" value="approve" required className="size-4 accent-[#111111]" /> Approve
          </label>
          <label className="flex min-h-11 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 text-sm">
            <input type="radio" name="decision" value="changes" className="size-4 accent-[#111111]" /> Ask for changes
          </label>
        </div>
      </fieldset>
      <div>
        <label htmlFor={`note-${id}`} className="text-sm font-semibold">Notes <span className="font-normal text-graphite">(needed when asking for changes)</span></label>
        <textarea id={`note-${id}`} name="note" rows={3} className={`${inputCls} resize-y`} />
      </div>
    </ActionForm>
  );
}
