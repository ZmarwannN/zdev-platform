/**
 * Website image uploads: only content managers can upload, the type comes from the bytes
 * (SVG/HTML refused), and the public route serves exactly what was stored.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createSession } from "@/lib/auth/session-store";
import { cleanupTestUsers, makeUser, testDb } from "./helpers";

let cookieValue: string | undefined;
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieValue && name === "zdev_session" ? { name, value: cookieValue } : undefined),
    set: () => {},
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.20" }),
}));
vi.mock("next/cache", () => ({ updateTag: () => {}, cacheLife: () => {}, cacheTag: () => {}, io: async () => {}, refresh: () => {} }));
vi.mock("@/lib/db", () => ({ db: testDb }));

const { uploadMediaImage } = await import("@/app/portal/content/media-actions");
const { GET } = await import("@/app/media/[file]/route");
const { AuthorizationError } = await import("@/lib/auth/dal");
const { sniffImage, imageSize, mediaIdFromUrl } = await import("@/lib/media/image");

// 2x3 PNG header (enough for sniffing and size).
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 2, 0, 0, 0, 3, 8, 6, 0, 0, 0]);
const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
const form = (bytes: Uint8Array, name: string, type: string) => {
  const f = new FormData();
  f.set("file", new File([bytes as BlobPart], name, { type }));
  return f;
};

type U = Awaited<ReturnType<typeof makeUser>>;
let owner: U, pm: U, dev: U, client: U;
const as = async (u: U) => {
  cookieValue = (await createSession(testDb, u.id)).token;
};

beforeAll(async () => {
  [owner, pm, dev, client] = await Promise.all([makeUser("OWNER"), makeUser("PROJECT_MANAGER"), makeUser("DEVELOPER"), makeUser("CLIENT")]);
});
beforeEach(() => {
  cookieValue = undefined;
});
afterAll(async () => {
  await cleanupTestUsers();
  await testDb.$disconnect();
});

describe("image sniffing", () => {
  it("recognises raster images by their bytes and refuses SVG", () => {
    expect(sniffImage(png)).toEqual({ mime: "image/png", ext: "png" });
    expect(imageSize(png, sniffImage(png)!)).toEqual({ width: 2, height: 3 });
    expect(sniffImage(svg)).toBeNull();
    expect(mediaIdFromUrl("/media/../../etc/passwd")).toBeNull();
    expect(mediaIdFromUrl("https://evil.example/media/x.png")).toBeNull();
  });
});

describe("uploadMediaImage", () => {
  it("refuses signed-out users and accounts without content.manage", async () => {
    await expect(uploadMediaImage(form(png, "a.png", "image/png"))).rejects.toBeInstanceOf(AuthorizationError);
    for (const u of [pm, dev, client]) {
      await as(u);
      await expect(uploadMediaImage(form(png, "a.png", "image/png"))).rejects.toBeInstanceOf(AuthorizationError);
    }
  });

  it("refuses an SVG even when it claims to be a PNG", async () => {
    await as(owner);
    expect(await uploadMediaImage(form(svg, "logo.png", "image/png"))).toEqual({ ok: false, error: "Use a PNG, JPG, WebP or GIF image." });
  });

  it("stores the image and serves it publicly with safe headers", async () => {
    await as(owner);
    const r = await uploadMediaImage(form(png, "shot.png", "image/png"));
    expect(r).toMatchObject({ ok: true, width: 2, height: 3 });
    if (!r.ok) return;
    expect(r.url).toMatch(/^\/media\/[0-9a-f-]{36}\.png$/);

    const file = r.url.split("/").pop()!;
    const res = await GET(new Request("http://x" + r.url), { params: Promise.resolve({ file }) });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(png);

    const missing = await GET(new Request("http://x"), { params: Promise.resolve({ file: "00000000-0000-0000-0000-000000000000.png" }) });
    expect(missing.status).toBe(404);
    const junk = await GET(new Request("http://x"), { params: Promise.resolve({ file: "x.svg" }) });
    expect(junk.status).toBe(404);
  });
});
