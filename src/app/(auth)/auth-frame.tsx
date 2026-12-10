import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

/** Two-column frame shared by sign-in, invitation and password pages. */
export function AuthFrame({ title, intro, children, footer }: { title: string; intro?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <div className="hidden keep-dark flex-col justify-between bg-ink p-12 text-paper lg:flex">
        <Link href="/" aria-label="Z.Dev home">
          <Logo tone="paper" />
        </Link>
        <div>
          <p className="font-display text-4xl font-extrabold leading-tight tracking-tight">
            One platform for the whole company<span className="text-signal">.</span>
          </p>
          <p className="mt-4 max-w-md text-[#b8b8b2]">Projects, clients, team and finances, in one secure place.</p>
        </div>
        <p className="font-mono text-xs text-[#8c8c86]">owner · project managers · developers · clients</p>
      </div>
      <div className="flex flex-col justify-center px-5 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <Link href="/" aria-label="Z.Dev home" className="lg:hidden">
            <Logo />
          </Link>
          <h1 className="mt-10 font-display text-3xl font-extrabold tracking-tight lg:mt-0">{title}</h1>
          {intro && <div className="mt-2 text-sm text-graphite">{intro}</div>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-sm text-graphite">{footer}</div>}
        </div>
      </div>
    </main>
  );
}

export const authField =
  "mt-2 block min-h-11 w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 text-base outline-none focus:border-ink focus:ring-2 focus:ring-signal/40";

export function LinkProblem({ message }: { message: string }) {
  return (
    <div className="space-y-5">
      <p role="alert" className="rounded-lg border border-signal-ink/30 bg-signal-soft px-3.5 py-2.5 text-sm text-signal-ink">
        {message}
      </p>
      <Link href="/login" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
        Go to sign in
      </Link>
    </div>
  );
}
