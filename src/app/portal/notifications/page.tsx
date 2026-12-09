import { EmptyState, PageBody, PageHeader } from "@/components/portal/page";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { markAllRead, openNotification } from "./actions";

export const metadata = { title: "Notifications" };

const ago = (d: Date, now: Date) => {
  const m = Math.round((now.getTime() - d.getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

export default async function NotificationsPage() {
  const me = await requireUser();
  const items = await db.notification.findMany({ where: { userId: me.id }, orderBy: { createdAt: "desc" }, take: 100 });
  const unread = items.filter((n) => !n.readAt).length;
  const now = new Date();
  return (
    <PageBody>
      <PageHeader
        eyebrow="Overview"
        title="Notifications"
        description={unread ? `${unread} unread` : "You're up to date."}
        actions={
          unread ? (
            <form action={markAllRead}>
              <button type="submit" className="min-h-11 rounded-lg border border-line-strong px-4 text-sm font-semibold hover:border-ink">Mark all as read</button>
            </form>
          ) : undefined
        }
      />
      <div className="mt-6">
        {items.length ? (
          <ul className="divide-y divide-line rounded-card border border-line bg-surface">
            {items.map((n) => (
              <li key={n.id}>
                <form action={openNotification.bind(null, n.id)}>
                  <button type="submit" className="flex w-full items-start gap-3 px-5 py-3.5 text-left hover:bg-paper">
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.readAt ? "bg-transparent" : "bg-signal"}`} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${n.readAt ? "" : "font-semibold"}`}>
                        {n.title}
                        {!n.readAt && <span className="sr-only"> (unread)</span>}
                      </span>
                      {n.body && <span className="block text-sm text-graphite">{n.body}</span>}
                    </span>
                    <span className="shrink-0 text-xs text-graphite">{ago(n.createdAt, now)}</span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No notifications yet" body="Assignments, approvals, invoices and requests show up here." />
        )}
      </div>
    </PageBody>
  );
}
