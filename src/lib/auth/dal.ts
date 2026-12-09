import "server-only";
import { io } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { readSessionToken } from "./cookies";
import { type Permission, resolvePermissions } from "./permissions";
import { type SessionUser, validateSession } from "./session-store";

// Data Access Layer: the only place that turns a request into a user.

export type CurrentUser = SessionUser & { permissions: Set<Permission> };

export class AuthorizationError extends Error {
  constructor(message = "You don't have permission to do that.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

/** The signed-in user for this request, or null. Deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = await readSessionToken();
  if (!token) return null;
  // Session checks compare against the current time: never part of a prerender.
  await io();
  const result = await validateSession(db, token);
  if (!result) return null;
  return { ...result.user, permissions: resolvePermissions(result.user.role, result.user.overrides) };
});

/** For pages: redirects to sign-in when there is no valid session. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** For pages: 404s (hides the page) when the user lacks the permission. */
export async function requirePagePermission(permission: Permission): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.permissions.has(permission)) notFound();
  return user;
}

/** For server actions: throws when not signed in or not allowed. */
export async function authorize(permission?: Permission): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthorizationError("Your session has ended. Please sign in again.");
  if (permission && !user.permissions.has(permission)) throw new AuthorizationError();
  return user;
}

export function can(user: Pick<CurrentUser, "permissions"> | null, permission: Permission) {
  return !!user?.permissions.has(permission);
}
