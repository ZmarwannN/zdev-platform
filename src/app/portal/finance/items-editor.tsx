"use client";

import { useState } from "react";
import { inputCls } from "@/components/portal/fields";

type Row = { key: number; description: string; quantity: string; unitPrice: string };

/** Invoice lines with add/remove and a live subtotal. Totals are recomputed on the server. */
export function ItemsEditor({ initial, currency }: { initial: { description: string; quantity: number; unitPrice: number }[]; currency: string }) {
  const [rows, setRows] = useState<Row[]>(
    (initial.length ? initial : [{ description: "", quantity: 1, unitPrice: 0 }]).map((r, i) => ({
      key: i,
      description: r.description,
      quantity: String(r.quantity),
      unitPrice: r.unitPrice ? String(r.unitPrice / 100) : "",
    })),
  );
  const [next, setNext] = useState(rows.length);
  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const subtotal = rows.reduce((s, r) => s + (Number(r.quantity) || 0) * (Number(r.unitPrice) || 0), 0);
  return (
    <fieldset>
      <legend className="text-sm font-semibold">Lines</legend>
      <div className="mt-2 space-y-3">
        {rows.map((r, i) => (
          <div key={r.key} className="grid grid-cols-[1fr_5rem_7rem_auto] items-end gap-2 sm:grid-cols-[1fr_6rem_8rem_auto]">
            <label className="text-xs text-graphite">
              {i === 0 ? "Description" : <span className="sr-only">Description</span>}
              <input name="item_description" value={r.description} onChange={(e) => update(r.key, { description: e.target.value })} className={inputCls} required={i === 0} />
            </label>
            <label className="text-xs text-graphite">
              {i === 0 ? "Qty" : <span className="sr-only">Quantity</span>}
              <input name="item_quantity" type="number" step="any" min="0" value={r.quantity} onChange={(e) => update(r.key, { quantity: e.target.value })} className={inputCls} />
            </label>
            <label className="text-xs text-graphite">
              {i === 0 ? "Unit price" : <span className="sr-only">Unit price</span>}
              <input name="item_price" type="number" step="0.01" min="0" value={r.unitPrice} onChange={(e) => update(r.key, { unitPrice: e.target.value })} className={inputCls} />
            </label>
            <button
              type="button"
              onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : rs))}
              className="mb-0.5 min-h-11 rounded-lg px-2 text-sm text-graphite hover:text-signal-ink disabled:opacity-30"
              disabled={rows.length === 1}
              aria-label={`Remove line ${i + 1}`}
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setRows((rs) => [...rs, { key: next, description: "", quantity: "1", unitPrice: "" }]);
            setNext((n) => n + 1);
          }}
          className="min-h-10 rounded-lg border border-line-strong px-3 text-sm font-semibold hover:border-ink"
        >
          Add line
        </button>
        <p className="text-sm">
          Subtotal <span className="font-mono font-semibold">{subtotal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {currency}</span>
        </p>
      </div>
    </fieldset>
  );
}
