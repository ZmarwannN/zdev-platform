import { z } from "zod";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const opt = <T extends z.ZodType>(s: T) => z.preprocess(blank, s.optional());
const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const date = opt(z.iso.date({ error: "Use a valid date." }));
const uuid = opt(z.uuid());

export const PROJECT_STATUSES = [
  "INQUIRY",
  "PLANNING",
  "PROPOSAL_SENT",
  "AWAITING_APPROVAL",
  "IN_DEVELOPMENT",
  "TESTING",
  "CLIENT_REVIEW",
  "REVISION",
  "COMPLETED",
  "ON_HOLD",
  "CANCELLED",
] as const;
export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export const TASK_STATUSES = ["TODO", "IN_PROGRESS", "IN_REVIEW", "BLOCKED", "DONE"] as const;
export const MILESTONE_STATUSES = ["PLANNED", "IN_PROGRESS", "AWAITING_APPROVAL", "APPROVED", "DONE"] as const;

export const projectSchema = z
  .object({
    name: z.string().trim().min(2, "Project name is required.").max(120),
    description: opt(z.string().trim().max(4000)),
    organizationId: uuid,
    managerId: uuid,
    status: z.enum(PROJECT_STATUSES),
    priority: z.enum(PRIORITIES),
    startDate: date,
    dueDate: date,
    budget: opt(
      z.preprocess(
        (v) => (typeof v === "string" ? Number(v.replace(/,/g, "")) : v),
        z.number({ error: "Enter a number." }).min(0).max(100_000_000).transform((n) => Math.round(n * 100)),
      ),
    ),
    currency: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().toUpperCase() : "USD"), z.string().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code.")),
    progress: opt(z.coerce.number().int().min(0).max(100)),
  })
  .refine((d) => !d.startDate || !d.dueDate || d.startDate <= d.dueDate, { message: "The due date is before the start date.", path: ["dueDate"] });

export const memberSchema = z.object({ userId: z.uuid({ error: "Choose a person." }), projectRole: opt(z.string().trim().max(60)) });

export const milestoneSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(160),
  description: opt(z.string().trim().max(2000)),
  dueDate: date,
  status: z.enum(MILESTONE_STATUSES).default("PLANNED"),
  requiresClientApproval: checkbox,
  order: z.preprocess((v) => (v === "" || v == null ? 0 : Number(v)), z.number().int().min(0).max(999)),
});

export const taskSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(200),
  description: opt(z.string().trim().max(5000)),
  status: z.enum(TASK_STATUSES).default("TODO"),
  priority: z.enum(PRIORITIES).default("MEDIUM"),
  assigneeId: uuid,
  milestoneId: uuid,
  dueDate: date,
  estimateHours: opt(z.coerce.number().min(0).max(1000)),
});

export const taskStatusSchema = z.object({ status: z.enum(TASK_STATUSES) });

export const commentSchema = z.object({ body: z.string().trim().min(1, "Write a comment.").max(4000) });

export const updateSchema = z.object({
  period: z.string().trim().min(2, "Add a period, e.g. Week 3.").max(80),
  summary: z.string().trim().min(10, "Write a short summary.").max(5000),
  visibleToClient: checkbox,
});

export const deliverableSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(160),
  description: opt(z.string().trim().max(2000)),
  url: opt(z.url({ protocol: /^https?$/, error: "Use a full link starting with https://" }).max(500)),
  milestoneId: uuid,
});

export const reviewSchema = z.object({
  decision: z.enum(["approve", "changes"]),
  note: opt(z.string().trim().max(2000)),
}).refine((d) => d.decision === "approve" || !!d.note, { message: "Tell us what to change.", path: ["note"] });

export const changeRequestSchema = z.object({
  title: z.string().trim().min(3, "Give it a short title.").max(160),
  description: z.string().trim().min(10, "Describe the change.").max(5000),
});

export const changeResponseSchema = z.object({
  status: z.enum(["OPEN", "ACCEPTED", "REJECTED", "DONE"]),
  response: opt(z.string().trim().max(3000)),
});
