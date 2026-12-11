"use client";

import { useState } from "react";
import { generateTempPassword } from "@/lib/accounts/temp-password";
import type { Credentials } from "@/lib/form-state";
import { inputCls } from "./fields";

/** Temporary password input with a Generate button. Left empty, the server generates one. */
export function TempPasswordField({ idPrefix }: { idPrefix?: string }) {
  const [value, setValue] = useState("");
  const id = idPrefix ? `${idPrefix}-tempPassword` : "tempPassword";
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">
        Temporary password <span className="font-normal text-graphite">(optional)</span>
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          name="tempPassword"
          type="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={128}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Leave empty to generate one"
          className={`${inputCls} font-mono`}
        />
        <button
          type="button"
          onClick={() => setValue(generateTempPassword())}
          className="mt-1.5 min-h-11 shrink-0 rounded-lg border border-ink px-3.5 text-sm font-semibold hover:bg-ink hover:text-paper"
        >
          Generate
        </button>
      </div>
      <p className="mt-1.5 text-xs text-graphite">
        At least 12 characters. They sign in with it once and must then choose their own password.
      </p>
    </div>
  );
}

/** Sign-in details shown to the owner once after creating an account or setting a temporary password. */
export function CredentialsCard({ credentials: c }: { credentials: Credentials }) {
  const [copied, setCopied] = useState(false);
  const text = `Hi ${c.name}, here are your Z.Dev portal sign-in details.\nSign in at: ${c.loginUrl}\nZ.Dev ID: ${c.publicId}\nEmail: ${c.email}\nTemporary password: ${c.password}\nYou'll be asked to choose your own password when you first sign in.`;
  const rows: [string, string, string?][] = [
    ["Sign in at", c.loginUrl],
    ["Z.Dev ID", c.publicId, "credential-id"],
    ["Email", c.email],
    ["Temporary password", c.password, "credential-password"],
  ];
  return (
    <div className="rounded-lg border border-line-strong bg-paper p-3.5">
      <p className="text-xs font-semibold text-graphite">Sign-in details. Copy them now: the password won&apos;t be shown again.</p>
      <dl className="mt-2 space-y-1.5 text-sm">
        {rows.map(([k, v, testId]) => (
          <div key={k} className="flex flex-wrap gap-x-3">
            <dt className="w-40 shrink-0 text-graphite">{k}</dt>
            <dd data-testid={testId} className="min-w-0 break-all font-mono">{v}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard?.writeText(text);
          setCopied(true);
        }}
        className="mt-3 min-h-10 rounded-lg border border-ink px-3.5 text-sm font-semibold hover:bg-ink hover:text-paper"
      >
        {copied ? "Copied" : "Copy sign-in details"}
      </button>
      <p className="mt-2 text-xs text-graphite">Send them privately, for example in a direct message. Only a secure hash of the password is stored.</p>
    </div>
  );
}
