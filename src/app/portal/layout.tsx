import type { Metadata } from "next";
import { Suspense } from "react";
import { PortalShell } from "@/components/portal/shell";
import { requireUser } from "@/lib/auth/dal";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { buildNav } from "@/lib/portal-nav";

export const metadata: Metadata = { title: { default: "Portal", template: "%s · Z.Dev Portal" }, robots: { index: false } };

async function Frame({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const unread = await db.notification.count({ where: { userId: user.id, readAt: null } });
  return (
    <PortalShell nav={buildNav(user, { "/portal/notifications": unread })} user={{ name: user.name, publicId: user.publicId, roleLabel: ROLE_LABELS[user.role] }}>
      {children}
    </PortalShell>
  );
}

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-paper lg:pl-64" aria-busy="true" />}>
      <Frame>{children}</Frame>
    </Suspense>
  );
}
