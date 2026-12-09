import type { Metadata } from "next";
import { Suspense } from "react";
import { InquiryForm } from "@/components/site/inquiry-form";
import { Card, Container, Eyebrow } from "@/components/ui";
import { getContactSettings, getServices } from "@/lib/content";

export const metadata: Metadata = {
  title: "Contact",
  description: "Tell Z.Dev about your project. Website, web app, business system or automation.",
};

const serviceToType: Record<string, string> = {
  "website-development": "Website",
  "web-application-development": "Web application",
  "custom-software-development": "Custom software",
  "business-management-systems": "Business management system",
  "dashboard-analytics": "Dashboard & analytics",
  "api-integration": "API integration",
  "workflow-automation": "Workflow automation",
  "ui-ux-design": "UI/UX design",
  "maintenance-support": "Maintenance & support",
};

async function Form({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const { service } = await searchParams;
  const services = await getServices();
  const match = services.find((s) => s.slug === service);
  return <InquiryForm serviceSlug={match?.slug} defaultProjectType={match ? serviceToType[match.slug] : undefined} />;
}

async function Direct() {
  const c = await getContactSettings();
  const hasAny = c.email || c.phone || c.whatsapp || c.location || c.socials?.length;
  return (
    <Card className="p-6">
      <p className="font-mono text-xs uppercase tracking-[0.14em] text-graphite">Direct contact</p>
      {hasAny ? (
        <ul className="mt-4 space-y-3 text-sm">
          {c.email && (
            <li>
              <span className="block text-graphite">Email</span>
              <a href={`mailto:${c.email}`} className="font-semibold">{c.email}</a>
            </li>
          )}
          {c.phone && (
            <li>
              <span className="block text-graphite">Phone</span>
              <a href={`tel:${c.phone}`} className="font-semibold">{c.phone}</a>
            </li>
          )}
          {c.whatsapp && (
            <li>
              <span className="block text-graphite">WhatsApp</span>
              <a href={`https://wa.me/${c.whatsapp.replace(/\D/g, "")}`} className="font-semibold" target="_blank" rel="noopener noreferrer">
                {c.whatsapp}
              </a>
            </li>
          )}
          {c.location && (
            <li>
              <span className="block text-graphite">Location</span>
              <span className="font-semibold">{c.location}</span>
            </li>
          )}
          {c.socials?.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4">
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-graphite">Use the form and we&apos;ll reply by email.</p>
      )}
    </Card>
  );
}

export default function ContactPage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  return (
    <section className="py-16 sm:py-24">
      <Container className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
        <div className="space-y-8">
          <div>
            <Eyebrow>Contact</Eyebrow>
            <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
              Tell us about your project<span className="text-signal">.</span>
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-graphite">
              A few details help us come back with the right questions. No commitment, no sales pressure.
            </p>
          </div>
          <ol className="space-y-4 text-sm">
            {["We read your brief and reply by email.", "A short call to understand goals and scope.", "You get a proposal with milestones and an estimate."].map((s, i) => (
              <li key={s} className="flex gap-4">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-ink font-mono text-xs text-paper">{i + 1}</span>
                <span className="pt-1">{s}</span>
              </li>
            ))}
          </ol>
          <Suspense fallback={null}>
            <Direct />
          </Suspense>
        </div>
        <Suspense fallback={<div className="min-h-[480px] rounded-card border border-line bg-surface" />}>
          <Form searchParams={searchParams} />
        </Suspense>
      </Container>
    </section>
  );
}
