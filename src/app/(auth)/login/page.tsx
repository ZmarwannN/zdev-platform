import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { getCurrentUser } from "@/lib/auth/dal";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

async function Gate({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getCurrentUser()) redirect("/portal");
  const { next } = await searchParams;
  return <LoginForm next={next} />;
}

export default function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-ink p-12 text-paper lg:flex">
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
          <h1 className="mt-10 font-display text-3xl font-extrabold tracking-tight lg:mt-0">Sign in</h1>
          <p className="mt-2 text-sm text-graphite">Use the account Z.Dev created for you.</p>
          <div className="mt-8">
            <Suspense fallback={<div className="h-64" />}>
              <Gate searchParams={searchParams} />
            </Suspense>
          </div>
          <p className="mt-8 text-sm text-graphite">
            Forgot your password? Ask your Z.Dev contact to send you a reset link.
          </p>
        </div>
      </div>
    </main>
  );
}
