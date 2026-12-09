import { z } from "zod";

export const PROJECT_TYPES = [
  "Website",
  "Web application",
  "Custom software",
  "Business management system",
  "Dashboard & analytics",
  "API integration",
  "Workflow automation",
  "UI/UX design",
  "Maintenance & support",
  "Not sure yet",
] as const;

export const BUDGETS = [
  "Under $2,000",
  "$2,000 – $5,000",
  "$5,000 – $15,000",
  "$15,000 – $50,000",
  "$50,000+",
  "Not sure yet",
] as const;

export const TIMELINES = ["As soon as possible", "1–3 months", "3–6 months", "Flexible"] as const;

const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optional = <T extends z.ZodType>(schema: T) => z.preprocess(blankToUndefined, schema.optional());

export const inquirySchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(120),
  email: z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email address.")).pipe(z.string().max(200)),
  company: optional(z.string().trim().max(160)),
  projectType: z.enum(PROJECT_TYPES, { error: "Please choose a project type." }),
  budget: z.enum(BUDGETS, { error: "Please choose a budget range." }),
  timeline: optional(z.enum(TIMELINES)),
  message: z.string().trim().min(20, "Please tell us a little more (at least 20 characters).").max(5000),
  serviceSlug: optional(z.string().trim().max(80)),
});

export type InquiryInput = z.infer<typeof inquirySchema>;

export type InquiryState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; message: string; fieldErrors?: Partial<Record<keyof InquiryInput, string[]>> };
