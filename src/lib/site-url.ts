/**
 * The site's public address, used for invite and reset links and metadata.
 *
 * Built from configuration, never from the request's Host header, so a forged
 * Host can't send people's links to another site.
 *
 * Order:
 * 1. On Vercel production, the project's production domain that Vercel itself
 *    reports (VERCEL_PROJECT_PRODUCTION_URL). It follows a custom domain once one
 *    is added, and it can't drift from the real address the way a hand-typed
 *    value can (links pointing at zdev.vercel.app instead of the real
 *    zdev-platform.vercel.app gave a 404).
 * 2. NEXT_PUBLIC_SITE_URL, for other hosts (Render) and local dev.
 * 3. On a Vercel preview, that deployment's own address.
 * 4. http://localhost:3000.
 */
export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  const candidates = [
    env.VERCEL_ENV === "production" ? env.VERCEL_PROJECT_PRODUCTION_URL : undefined,
    env.NEXT_PUBLIC_SITE_URL,
    env.VERCEL_URL,
  ];
  for (const raw of candidates) {
    const url = normalize(raw);
    if (url) return url;
  }
  return "http://localhost:3000";
}

/** Accepts "example.com", "https://example.com/" or " https://example.com/path "; returns the origin or null. */
function normalize(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    return new URL(withScheme).origin;
  } catch {
    return null;
  }
}

/** Absolute link to a path on this site. */
export function absoluteUrl(path: string, env?: Record<string, string | undefined>) {
  return new URL(path, siteUrl(env)).toString();
}
