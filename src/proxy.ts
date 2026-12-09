import { type NextRequest, NextResponse } from "next/server";

// Optimistic check only: no cookie means no session, so skip straight to sign-in.
// Every portal page and action still validates the session on the server.
export function proxy(request: NextRequest) {
  const hasCookie = request.cookies.has("__Host-zdev_session") || request.cookies.has("zdev_session");
  if (!hasCookie) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/portal", "/portal/:path*"] };
