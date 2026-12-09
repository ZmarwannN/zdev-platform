import type { InquiryStatus } from "@/generated/prisma/enums";

export const INQUIRY_STATUS: Record<InquiryStatus, { label: string; tone: "signal" | "info" | "good" | "neutral" }> = {
  NEW: { label: "New", tone: "signal" },
  CONTACTED: { label: "Contacted", tone: "info" },
  CONVERTED: { label: "Converted", tone: "good" },
  CLOSED: { label: "Closed", tone: "neutral" },
};
