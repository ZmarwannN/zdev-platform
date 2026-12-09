export type FormState =
  | { status: "idle" }
  | { status: "error"; message: string }
  // link: a one-time invite or reset link to show the owner once (never stored in plain text).
  | { status: "success"; message?: string; link?: string };

export const ok = (message?: string, link?: string): FormState => ({ status: "success", message, link });
export const fail = (message: string): FormState => ({ status: "error", message });
