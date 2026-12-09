import type { ReactNode } from "react";

export const inputCls =
  "mt-1.5 block min-h-11 w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 text-base outline-none transition focus:border-ink focus:ring-2 focus:ring-signal/40 sm:text-sm";

type Base = { name: string; label: string; hint?: ReactNode; required?: boolean; className?: string; /** Makes ids unique when one page has several forms. */ idPrefix?: string };
const fid = (p: { name: string; idPrefix?: string }) => (p.idPrefix ? `${p.idPrefix}-${p.name}` : p.name);

function Label({ name, label, required, idPrefix }: Pick<Base, "name" | "label" | "required" | "idPrefix">) {
  return (
    <label htmlFor={fid({ name, idPrefix })} className="text-sm font-semibold">
      {label}
      {!required && <span className="font-normal text-graphite"> (optional)</span>}
    </label>
  );
}

function Hint({ children }: { children?: ReactNode }) {
  return children ? <p className="mt-1.5 text-xs text-graphite">{children}</p> : null;
}

export function TextField({
  defaultValue,
  type = "text",
  placeholder,
  ...p
}: Base & { defaultValue?: string | number | null; type?: string; placeholder?: string }) {
  return (
    <div className={p.className}>
      <Label {...p} />
      <input id={fid(p)} name={p.name} type={type} required={p.required} placeholder={placeholder} defaultValue={defaultValue ?? ""} className={inputCls} />
      <Hint>{p.hint}</Hint>
    </div>
  );
}

export function TextArea({ defaultValue, rows = 4, placeholder, ...p }: Base & { defaultValue?: string | null; rows?: number; placeholder?: string }) {
  return (
    <div className={p.className}>
      <Label {...p} />
      <textarea id={fid(p)} name={p.name} rows={rows} required={p.required} placeholder={placeholder} defaultValue={defaultValue ?? ""} className={`${inputCls} resize-y`} />
      <Hint>{p.hint}</Hint>
    </div>
  );
}

export function SelectField({
  defaultValue,
  options,
  ...p
}: Base & { defaultValue?: string | null; options: { value: string; label: string }[] }) {
  return (
    <div className={p.className}>
      <Label {...p} />
      <select id={fid(p)} name={p.name} required={p.required} defaultValue={defaultValue ?? ""} className={inputCls}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Hint>{p.hint}</Hint>
    </div>
  );
}

export function Checkbox({ name, label, defaultChecked, hint }: { name: string; label: string; defaultChecked?: boolean; hint?: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-line bg-surface p-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 size-5 accent-[#111111]" />
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-graphite">{hint}</span>}
      </span>
    </label>
  );
}
