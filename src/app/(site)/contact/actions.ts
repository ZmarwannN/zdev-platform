"use server";

import { headers } from "next/headers";
import { db } from "@/lib/db";
import { inquirySchema, type InquiryState } from "@/lib/inquiry";
import { rateLimit } from "@/lib/rate-limit";

export async function submitInquiry(_prev: InquiryState, formData: FormData): Promise<InquiryState> {
  // Honeypot: real visitors never fill this hidden field.
  if (formData.get("website")) return { status: "success" };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  const limit = rateLimit(`inquiry:${ip}`, 5, 60 * 60 * 1000);
  if (!limit.ok) {
    return { status: "error", message: "Too many inquiries from your connection. Please try again later." };
  }

  const parsed = inquirySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors = Object.fromEntries(
      parsed.error.issues.map((i) => [i.path[0], [i.message]]),
    ) as Extract<InquiryState, { status: "error" }>["fieldErrors"];
    return { status: "error", message: "Please check the highlighted fields.", fieldErrors };
  }

  try {
    await db.inquiry.create({ data: { ...parsed.data, ip } });
  } catch (err) {
    console.error("inquiry.create failed", err);
    return { status: "error", message: "Something went wrong on our side. Please try again in a moment." };
  }
  return { status: "success" };
}
