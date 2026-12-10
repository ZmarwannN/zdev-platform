export function FormMessage({ state }: { state: { status: string; message?: string } }) {
  if (state.status === "error")
    return (
      <p role="alert" className="rounded-lg border border-signal-ink/30 bg-signal-soft px-3.5 py-2.5 text-sm text-signal-ink">
        {state.message}
      </p>
    );
  if (state.status === "success" && state.message)
    return (
      <p role="status" className="rounded-lg border border-good/25 bg-good-soft px-3.5 py-2.5 text-sm text-good">
        {state.message}
      </p>
    );
  return null;
}
