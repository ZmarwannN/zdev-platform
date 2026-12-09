import type { ChangeRequestStatus, MilestoneStatus, Priority, ProjectStatus, ReviewStatus, TaskStatus } from "@/generated/prisma/enums";

type Tone = "neutral" | "signal" | "good" | "info";
type L<T extends string> = Record<T, { label: string; tone: Tone }>;

export const PROJECT_STATUS: L<ProjectStatus> = {
  INQUIRY: { label: "Inquiry", tone: "neutral" },
  PLANNING: { label: "Planning", tone: "info" },
  PROPOSAL_SENT: { label: "Proposal sent", tone: "info" },
  AWAITING_APPROVAL: { label: "Awaiting approval", tone: "signal" },
  IN_DEVELOPMENT: { label: "In development", tone: "info" },
  TESTING: { label: "Testing", tone: "info" },
  CLIENT_REVIEW: { label: "Client review", tone: "signal" },
  REVISION: { label: "Revision", tone: "signal" },
  COMPLETED: { label: "Completed", tone: "good" },
  ON_HOLD: { label: "On hold", tone: "neutral" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export const PRIORITY: L<Priority> = {
  LOW: { label: "Low", tone: "neutral" },
  MEDIUM: { label: "Medium", tone: "info" },
  HIGH: { label: "High", tone: "signal" },
  URGENT: { label: "Urgent", tone: "signal" },
};

export const TASK_STATUS: L<TaskStatus> = {
  TODO: { label: "To do", tone: "neutral" },
  IN_PROGRESS: { label: "In progress", tone: "info" },
  IN_REVIEW: { label: "In review", tone: "signal" },
  BLOCKED: { label: "Blocked", tone: "signal" },
  DONE: { label: "Done", tone: "good" },
};

export const MILESTONE_STATUS: L<MilestoneStatus> = {
  PLANNED: { label: "Planned", tone: "neutral" },
  IN_PROGRESS: { label: "In progress", tone: "info" },
  AWAITING_APPROVAL: { label: "Awaiting your approval", tone: "signal" },
  APPROVED: { label: "Approved", tone: "good" },
  DONE: { label: "Done", tone: "good" },
};

export const REVIEW_STATUS: L<ReviewStatus> = {
  SUBMITTED: { label: "Waiting for review", tone: "signal" },
  APPROVED: { label: "Approved", tone: "good" },
  CHANGES_REQUESTED: { label: "Changes requested", tone: "neutral" },
};

export const CHANGE_STATUS: L<ChangeRequestStatus> = {
  OPEN: { label: "Open", tone: "signal" },
  ACCEPTED: { label: "Accepted", tone: "info" },
  REJECTED: { label: "Declined", tone: "neutral" },
  DONE: { label: "Done", tone: "good" },
};

export const options = <T extends string>(l: L<T>) => (Object.keys(l) as T[]).map((value) => ({ value, label: l[value].label }));

export const fmtDate = (d: Date | null | undefined) => (d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");
