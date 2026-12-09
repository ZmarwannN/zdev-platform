import { beforeEach, describe, expect, it } from "vitest";
import { _resetRateLimits, rateLimit } from "@/lib/rate-limit";

describe("rateLimit", () => {
  beforeEach(() => _resetRateLimits());

  it("blocks after the limit and resets after the window", () => {
    const t = 1_000_000;
    for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 1000, t).ok).toBe(true);
    expect(rateLimit("k", 3, 1000, t + 10).ok).toBe(false);
    expect(rateLimit("other", 3, 1000, t + 10).ok).toBe(true);
    expect(rateLimit("k", 3, 1000, t + 1001).ok).toBe(true);
  });
});
