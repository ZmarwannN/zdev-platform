import { describe, expect, it } from "vitest";
import { inquirySchema } from "@/lib/inquiry";

const valid = {
  name: "Sara Ahmed",
  email: "  Sara@Example.com ",
  company: "",
  projectType: "Web application",
  budget: "$5,000 – $15,000",
  timeline: "",
  message: "We need a client portal for our agency with invoices.",
};

describe("inquirySchema", () => {
  it("accepts a valid inquiry and normalises fields", () => {
    const r = inquirySchema.parse(valid);
    expect(r.email).toBe("sara@example.com");
    expect(r.company).toBeUndefined();
    expect(r.timeline).toBeUndefined();
  });

  it("rejects bad email, short message and unknown options", () => {
    const r = inquirySchema.safeParse({ ...valid, email: "nope", message: "hi", budget: "a million" });
    expect(r.success).toBe(false);
    const fields = r.error!.issues.map((i) => i.path[0]);
    expect(fields).toEqual(expect.arrayContaining(["email", "message", "budget"]));
  });
});
