import { PageBody } from "@/components/portal/page";
import { ButtonLink } from "@/components/ui";

export default function PortalNotFound() {
  return (
    <PageBody>
      <div className="grid-bg rounded-card border border-dashed border-line-strong px-6 py-16 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-signal-ink">404</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold">Page not found</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-graphite">This page doesn&apos;t exist, or your account doesn&apos;t have access to it.</p>
        <ButtonLink href="/portal" variant="dark" className="mt-6">Back to dashboard</ButtonLink>
      </div>
    </PageBody>
  );
}
