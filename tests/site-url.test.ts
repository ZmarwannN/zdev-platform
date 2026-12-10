import { describe, expect, it } from "vitest";
import { absoluteUrl, siteUrl } from "@/lib/site-url";

describe("siteUrl", () => {
  it("uses Vercel's production domain over a mistyped NEXT_PUBLIC_SITE_URL", () => {
    const env = { VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "zdev-platform.vercel.app", NEXT_PUBLIC_SITE_URL: "https://zdev.vercel.app" };
    expect(siteUrl(env)).toBe("https://zdev-platform.vercel.app");
    expect(absoluteUrl("/invite/abc", env)).toBe("https://zdev-platform.vercel.app/invite/abc");
  });

  it("uses NEXT_PUBLIC_SITE_URL off Vercel and tolerates a trailing slash or missing scheme", () => {
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://zdev.onrender.com/" })).toBe("https://zdev.onrender.com");
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: " zdev.example.com " })).toBe("https://zdev.example.com");
  });

  it("uses the deployment's own address on a Vercel preview", () => {
    expect(siteUrl({ VERCEL_ENV: "preview", VERCEL_PROJECT_PRODUCTION_URL: "zdev-platform.vercel.app", VERCEL_URL: "zdev-abc.vercel.app" })).toBe("https://zdev-abc.vercel.app");
  });

  it("falls back to localhost", () => {
    expect(siteUrl({})).toBe("http://localhost:3000");
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "http://" })).toBe("http://localhost:3000");
  });
});
