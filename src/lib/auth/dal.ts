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

/**
 * The session's user, including one still on a temporary password. Only the
 * choose-your-password screen should use this directly.
 */
export const getSessionUser = cache(async (): Promise<CurrentUser | null> => {
  const token = await readSessionToken();
  if (!token) return null;
  // Session checks compare against the current time: never part of a prerender.
  await io();
  const result = await validateSession(db, token);
  if (!result) return null;
  return { ...result.user, permissions: resolvePermissions(result.user.role, result.user.overrides) };
});

/**
 * The signed-in user for this request, or null. Someone still on a temporary
 * password counts as not signed in until they choose their own.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const user = await getSessionUser();
  return user && !user.mustChangePassword ? user : null;
}

export const CHOOSE_PASSWORD_PATH = "/choose-password";

/** For pages: redirects to sign-in when there is no valid session. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect(CHOOSE_PASSWORD_PATH);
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
  const user = await getSessionUser();
  if (!user) throw new AuthorizationError("Your session has ended. Please sign in again.");
  if (user.mustChangePassword) throw new AuthorizationError("Choose your own password first.");
  if (permission && !user.permissions.has(permission)) throw new AuthorizationError();
  return user;
}

export function can(user: Pick<CurrentUser, "permissions"> | null, permission: Permission) {
  return !!user?.permissions.has(permission);
}
