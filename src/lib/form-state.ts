/** Sign-in details for a member, shown to the owner once so they can share them. */
export type Credentials = { name: string; publicId: string; email: string; password: string; loginUrl: string };

export type FormState =
  | { status: "idle" }
  | { status: "error"; message: string }
  // link: a one-time invite or reset link to show the owner once (never stored in plain text).
  // credentials: a temporary password to show the owner once (only its hash is stored).
  | { status: "success"; message?: string; link?: string; credentials?: Credentials };

export const ok = (message?: string, link?: string, credentials?: Credentials): FormState => ({ status: "success", message, link, credentials });
export const fail = (message: string): FormState => ({ status: "error", message });
