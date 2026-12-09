import "server-only";
import { cookies } from "next/headers";

const secure = process.env.NODE_ENV === "production";
// __Host- prefix: Secure, path=/, no Domain; the browser rejects anything else.
export const SESSION_COOKIE = secure ? "__Host-zdev_session" : "zdev_session";

export async function setSessionCookie(token: string, expiresAt: Date) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  (await cookies()).set(SESSION_COOKIE, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
}

export async function readSessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}
