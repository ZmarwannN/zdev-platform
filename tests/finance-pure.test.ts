import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
import { ageBucket, computeTotals, effectiveStatus, statusAfterPayments } from "@/lib/finance/invoice";
import { checkUpload, safeFileName } from "@/lib/files/policy";
const { toCsv } = await import("@/lib/reports");

describe("invoice maths", () => {
  it("adds lines and tax in whole cents", () => {
    expect(computeTotals([{ quantity: 2, unitPrice: 15000 }, { quantity: 1.5, unitPrice: 3333 }], 1400)).toEqual({ subtotal: 35000, tax: 4900, total: 39900 });
    expect(computeTotals([], 0).total).toBe(0);
  });

  it("derives overdue from the due date and paid from payments", () => {
    const now = new Date("2026-12-09T12:00:00Z");
    const inv = (status: "DRAFT" | "SENT" | "VOID", due: string | null) => ({ status, total: 10000, dueDate: due ? new Date(due) : null });
    expect(effectiveStatus(inv("SENT", "2026-12-09"), 0, now)).toBe("SENT"); // due today is not late
    expect(effectiveStatus(inv("SENT", "2026-12-08"), 0, now)).toBe("OVERDUE");
    expect(effectiveStatus(inv("SENT", "2026-12-08"), 10000, now)).toBe("PAID");
    expect(effectiveStatus(inv("SENT", "2026-12-20"), 5000, now)).toBe("PARTIALLY_PAID");
    expect(effectiveStatus(inv("DRAFT", "2026-01-01"), 0, now)).toBe("DRAFT");
    expect(effectiveStatus(inv("VOID", "2026-01-01"), 0, now)).toBe("VOID");
    expect(statusAfterPayments(10000, 0)).toBe("SENT");
    expect(statusAfterPayments(10000, 10000)).toBe("PAID");
  });

  it("buckets balances by days late", () => {
    const now = new Date("2026-12-09T00:00:00Z");
    expect(ageBucket(new Date("2026-12-09"), now)).toBe("current");
    expect(ageBucket(new Date("2026-11-30"), now)).toBe("1-30");
    expect(ageBucket(new Date("2026-10-20"), now)).toBe("31-60");
    expect(ageBucket(new Date("2026-08-01"), now)).toBe("90+");
  });
});

describe("uploads", () => {
  it("allows documents and images up to 4 MB only", () => {
    expect(checkUpload({ name: "brief.pdf", size: 1000 })).toBeNull();
    expect(checkUpload({ name: "logo.PNG", size: 1000 })).toBeNull();
    expect(checkUpload({ name: "setup.exe", size: 1000 })).toMatch(/isn't allowed/);
    expect(checkUpload({ name: "page.html", size: 1000 })).toMatch(/isn't allowed/);
    expect(checkUpload({ name: "big.pdf", size: 5 * 1024 * 1024 })).toMatch(/4 MB/);
    expect(checkUpload({ name: "empty.pdf", size: 0 })).toMatch(/Choose/);
  });
  it("strips paths and header-breaking characters from names", () => {
    expect(safeFileName("../../etc/passwd")).toBe("passwd");
    expect(safeFileName('C:\\Users\\me\\a"b\r\n.pdf')).toBe("ab.pdf");
  });
});

describe("CSV export", () => {
  it("quotes fields and neutralises formulas", () => {
    const csv = toCsv([{ name: '=HYPERLINK("x")', note: "a,b", n: 3 }]);
    expect(csv).toBe(`name,note,n\n"'=HYPERLINK(""x"")","a,b",3\n`);
  });
});
