import { describe, expect, it } from "vitest";
import { checkNewPassword, hashPassword, verifyPassword } from "@/lib/auth/password";

process.env.HIBP_CHECK = "off";

describe("passwords", () => {
  it("hashes with Argon2id and verifies", async () => {
    const h = await hashPassword("correct horse battery staple");
    expect(h.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(h, "correct horse battery staple")).toBe(true);
    expect(await verifyPassword(h, "wrong")).toBe(false);
    expect(await verifyPassword("not-a-hash", "x")).toBe(false);
  });

  it("enforces length and rejects passwords containing the email name", async () => {
    expect(await checkNewPassword("short")).toMatch(/at least 12/);
    expect(await checkNewPassword("maro.zdev-2026-secure", { email: "maro.zdev@example.com" })).toMatch(/email/);
    expect(await checkNewPassword("a-long-unique-passphrase-91")).toBeNull();
  });
});
