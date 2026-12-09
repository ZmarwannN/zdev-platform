import Link from "next/link";
import type { ReactNode } from "react";

// Shared portal views: a view switcher, a month calendar and a timeline (Gantt-style).
// All date maths is in UTC, matching how dates are stored (midnight UTC).

const DAY = 86_400_000;
const utcDay = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type Tone = "ink" | "signal" | "good" | "muted";
const toneBar: Record<Tone, string> = {
  ink: "bg-ink text-paper",
  signal: "bg-signal text-ink",
  good: "bg-[#1f7a4d] text-white",
  muted: "bg-line-strong text-ink",
};
const toneDot: Record<Tone, string> = { ink: "bg-ink", signal: "bg-signal", good: "bg-[#1f7a4d]", muted: "bg-graphite" };

export function ViewSwitcher<V extends string>({
  views,
  current,
  href,
}: {
  views: readonly { key: V; label: string }[];
  current: V;
  href: (v: V) => string;
}) {
  return (
    <div role="group" aria-label="View" className="inline-flex rounded-lg border border-line-strong bg-surface p-0.5">
      {views.map((v) => (
        <Link
          key={v.key}
          href={href(v.key)}
          aria-current={current === v.key ? "page" : undefined}
          className={`flex min-h-9 items-center rounded-md px-3 text-sm font-medium ${current === v.key ? "bg-ink text-paper" : "text-graphite hover:text-ink"}`}
        >
          {v.label}
        </Link>
      ))}
    </div>
  );
}

export function pickView<V extends string>(views: readonly { key: V }[], value: string | undefined, fallback: V): V {
  return views.find((v) => v.key === value)?.key ?? fallback;
}

// ───────── Month calendar ─────────

export type CalendarEvent = { id: string; date: Date; label: string; href: string; tone?: Tone; kind?: string };

/** Parses ?month=YYYY-MM; defaults to the current month. */
export function parseMonth(value: string | undefined, today = new Date()) {
  const m = value?.match(/^(\d{4})-(\d{2})$/);
  const y = m ? Number(m[1]) : today.getUTCFullYear();
  const mo = m ? Math.min(Math.max(Number(m[2]), 1), 12) - 1 : today.getUTCMonth();
  return { year: y, month: mo };
}
const monthKey = (y: number, m: number) => {
  const d = new Date(Date.UTC(y, m, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

export function MonthCalendar({
  year,
  month,
  events,
  monthHref,
  today = new Date(),
}: {
  year: number;
  month: number;
  events: CalendarEvent[];
  monthHref: (key: string) => string;
  today?: Date;
}) {
  const first = Date.UTC(year, month, 1);
  const offset = (new Date(first).getUTCDay() + 6) % 7; // Monday first
  const start = first - offset * DAY;
  const days = Array.from({ length: 42 }, (_, i) => start + i * DAY);
  const byDay = new Map<number, CalendarEvent[]>();
  for (const e of events) {
    const k = utcDay(e.date);
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }
  const todayKey = utcDay(today);
  const inMonth = events.filter((e) => new Date(e.date).getUTCMonth() === month && new Date(e.date).getUTCFullYear() === year);

  return (
    <div className="rounded-card border border-line bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <h2 className="font-display text-lg font-bold">
          {MONTHS[month]} {year}
        </h2>
        <div className="flex gap-1.5">
          <Link href={monthHref(monthKey(year, month - 1))} aria-label="Previous month" className="grid size-9 place-items-center rounded-lg border border-line-strong hover:border-ink">
            ‹
          </Link>
          <Link href={monthHref(monthKey(today.getUTCFullYear(), today.getUTCMonth()))} className="flex min-h-9 items-center rounded-lg border border-line-strong px-3 text-sm hover:border-ink">
            Today
          </Link>
          <Link href={monthHref(monthKey(year, month + 1))} aria-label="Next month" className="grid size-9 place-items-center rounded-lg border border-line-strong hover:border-ink">
            ›
          </Link>
        </div>
      </div>
      {/* Grid on larger screens */}
      <div className="hidden md:block">
        <div className="grid grid-cols-7 border-b border-line text-center font-mono text-[11px] uppercase tracking-wide text-graphite">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div key={d} className="py-2">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const date = new Date(d);
            const outside = date.getUTCMonth() !== month;
            const list = byDay.get(d) ?? [];
            return (
              <div key={d} className={`min-h-28 border-b border-r border-line p-1.5 [&:nth-child(7n)]:border-r-0 ${outside ? "bg-paper/60" : ""}`}>
                <span className={`inline-grid size-6 place-items-center rounded-full text-xs ${d === todayKey ? "bg-signal font-bold text-ink" : outside ? "text-graphite/60" : "text-graphite"}`}>
                  {date.getUTCDate()}
                </span>
                <ul className="mt-1 space-y-1">
                  {list.slice(0, 3).map((e) => (
                    <li key={e.id}>
                      <Link href={e.href} title={`${e.kind ? `${e.kind}: ` : ""}${e.label}`} className={`block truncate rounded px-1.5 py-0.5 text-[11px] font-medium ${toneBar[e.tone ?? "ink"]}`}>
                        {e.label}
                      </Link>
                    </li>
                  ))}
                  {list.length > 3 && <li className="px-1.5 text-[11px] text-graphite">+{list.length - 3} more</li>}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
      {/* Agenda on phones */}
      <ul className="divide-y divide-line md:hidden">
        {inMonth.length ? (
          inMonth
            .sort((a, b) => +a.date - +b.date)
            .map((e) => (
              <li key={e.id}>
                <Link href={e.href} className="flex items-center gap-3 px-4 py-3 text-sm">
                  <span className="w-12 shrink-0 font-mono text-xs text-graphite">
                    {new Date(e.date).getUTCDate()} {MONTHS[new Date(e.date).getUTCMonth()]}
                  </span>
                  <span className={`size-2 shrink-0 rounded-full ${toneDot[e.tone ?? "ink"]}`} aria-hidden="true" />
                  <span className="min-w-0 truncate font-medium">{e.label}</span>
                  {e.kind && <span className="ml-auto shrink-0 text-xs text-graphite">{e.kind}</span>}
                </Link>
              </li>
            ))
        ) : (
          <li className="px-4 py-6 text-sm text-graphite">Nothing scheduled this month.</li>
        )}
      </ul>
    </div>
  );
}

// ───────── Timeline ─────────

export type TimelineItem = {
  id: string;
  label: string;
  sub?: ReactNode;
  start: Date | null;
  end: Date | null;
  href: string;
  tone?: Tone;
  progress?: number;
};

export function Timeline({ items, today = new Date(), empty }: { items: TimelineItem[]; today?: Date; empty: string }) {
  const dated = items
    .map((i) => {
      const s = i.start ?? i.end;
      const e = i.end ?? i.start;
      return s && e ? { ...i, s: utcDay(s), e: Math.max(utcDay(e), utcDay(s)) } : null;
    })
    .filter((i): i is NonNullable<typeof i> => i !== null)
    .sort((a, b) => a.s - b.s);
  const undated = items.filter((i) => !i.start && !i.end);
  if (!dated.length) {
    return (
      <div className="rounded-card border border-line bg-surface p-6 text-sm text-graphite">
        {empty}
        {undated.length > 0 && <UndatedList items={undated} />}
      </div>
    );
  }
  const t = utcDay(today);
  const min0 = Math.min(...dated.map((i) => i.s), t);
  const max0 = Math.max(...dated.map((i) => i.e), t);
  const minD = new Date(min0);
  const maxD = new Date(max0);
  const min = Date.UTC(minD.getUTCFullYear(), minD.getUTCMonth(), 1);
  const max = Date.UTC(maxD.getUTCFullYear(), maxD.getUTCMonth() + 1, 1);
  const span = max - min;
  const pct = (v: number) => ((v - min) / span) * 100;
  const months: { key: number; left: number; label: string }[] = [];
  for (let d = new Date(min); +d < max; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    months.push({ key: +d, left: pct(+d), label: `${MONTHS[d.getUTCMonth()]}${d.getUTCMonth() === 0 || +d === min ? ` ${d.getUTCFullYear()}` : ""}` });
  }
  const width = Math.max(720, months.length * 110);

  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface">
      <div className="overflow-x-auto">
        <div style={{ minWidth: width + 220 }}>
          <div className="flex border-b border-line">
            <div className="w-[220px] shrink-0 px-4 py-2 font-mono text-[11px] uppercase tracking-wide text-graphite">Item</div>
            <div className="relative h-9 flex-1">
              {months.map((m) => (
                <span key={m.key} className="absolute top-0 h-full border-l border-line pl-1.5 pt-2 font-mono text-[11px] text-graphite" style={{ left: `${m.left}%` }}>
                  {m.label}
                </span>
              ))}
            </div>
          </div>
          <ul>
            {dated.map((i) => {
              const left = pct(i.s);
              const w = Math.max(pct(i.e + DAY) - left, 0.8);
              return (
                <li key={i.id} className="flex border-b border-line last:border-b-0">
                  <Link href={i.href} className="w-[220px] shrink-0 px-4 py-2.5 hover:bg-paper">
                    <span className="block truncate text-sm font-semibold">{i.label}</span>
                    {i.sub && <span className="block truncate text-xs text-graphite">{i.sub}</span>}
                  </Link>
                  <div className="relative flex-1">
                    {months.map((m) => (
                      <span key={m.key} className="absolute inset-y-0 border-l border-line/70" style={{ left: `${m.left}%` }} aria-hidden="true" />
                    ))}
                    <span className="absolute inset-y-0 w-px bg-signal" style={{ left: `${pct(t)}%` }} aria-hidden="true" />
                    <Link
                      href={i.href}
                      title={`${i.label}: ${new Date(i.s).toISOString().slice(0, 10)} → ${new Date(i.e).toISOString().slice(0, 10)}`}
                      className={`absolute top-1/2 flex h-6 -translate-y-1/2 items-center overflow-hidden rounded-md ${toneBar[i.tone ?? "ink"]}`}
                      style={{ left: `${left}%`, width: `${w}%` }}
                    >
                      {typeof i.progress === "number" && <span className="absolute inset-y-0 left-0 bg-white/20" style={{ width: `${i.progress}%` }} aria-hidden="true" />}
                      <span className="relative truncate px-2 text-[11px] font-semibold">{typeof i.progress === "number" ? `${i.progress}%` : ""}</span>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      {undated.length > 0 && (
        <div className="border-t border-line p-4">
          <UndatedList items={undated} />
        </div>
      )}
    </div>
  );
}

function UndatedList({ items }: { items: TimelineItem[] }) {
  return (
    <div className="mt-2">
      <p className="font-mono text-[11px] uppercase tracking-wide text-graphite">No dates yet</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((i) => (
          <li key={i.id}>
            <Link href={i.href} className="inline-flex min-h-9 items-center rounded-full border border-line-strong px-3 text-sm hover:border-ink">
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
