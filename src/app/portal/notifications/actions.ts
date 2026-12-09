"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { authorize } from "@/lib/auth/dal";
import { db } from "@/lib/db";

/** Marks one of the caller's own notifications read and follows its link. */
export async function openNotification(id: string) {
  const me = await authorize();
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/portal/notifications");
  const n = await db.notification.findFirst({ where: { id, userId: me.id } });
  if (!n) redirect("/portal/notifications");
  if (!n.readAt) await db.notification.update({ where: { id }, data: { readAt: new Date() } });
  // Links are written by the server as internal paths; refuse anything else.
  redirect(n.link && n.link.startsWith("/portal") && !n.link.startsWith("//") ? n.link : "/portal/notifications");
}

export async function markAllRead() {
  const me = await authorize();
  await db.notification.updateMany({ where: { userId: me.id, readAt: null }, data: { readAt: new Date() } });
  refresh();
}
