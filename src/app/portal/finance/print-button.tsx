"use client";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="min-h-11 rounded-lg border border-ink px-4 text-sm font-semibold hover:bg-ink hover:text-paper">
      Print or save as PDF
    </button>
  );
}
