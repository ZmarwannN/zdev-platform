export type FormState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message?: string };

export const ok = (message?: string): FormState => ({ status: "success", message });
export const fail = (message: string): FormState => ({ status: "error", message });
