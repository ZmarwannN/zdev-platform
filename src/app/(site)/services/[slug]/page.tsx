import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ServiceIcon } from "@/components/service-icon";
import { ArrowRight, ButtonLink, Card, Container, Eyebrow } from "@/components/ui";
import { getService, getServices } from "@/lib/content";

type Params = { slug: string };

export async function generateStaticParams(): Promise<Params[]> {
  const services = await getServices();
  return services.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const service = await getService((await params).slug);
  return service ? { title: service.title, description: service.summary } : {};
}

async function ServiceDetail({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const [service, all] = await Promise.all([getService(slug), getServices()]);
  if (!service) notFound();
  const others = all.filter((s) => s.slug !== slug).slice(0, 4);

  return (
    <>
      <section className="border-b border-line py-16 sm:py-20">
        <Container>
          <Link href="/services" className="text-sm font-medium text-graphite hover:text-ink">
            ← All services
          </Link>
          <div className="mt-8 flex items-center gap-4">
            <span className="inline-flex size-14 items-center justify-center rounded-xl bg-signal">
              <ServiceIcon name={service.icon} className="size-7" />
            </span>
            <Eyebrow>Service</Eyebrow>
          </div>
          <h1 className="mt-6 max-w-3xl font-display text-4xl font-extrabold tracking-tight sm:text-6xl">{service.title}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-graphite">{service.summary}</p>
        </Container>
      </section>
      <section className="py-16 sm:py-20">
        <Container className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
          <div>
            <div className="space-y-4 text-base leading-relaxed whitespace-pre-line">{service.description}</div>
            {service.features.length > 0 && (
              <>
                <h2 className="mt-12 font-display text-2xl font-extrabold">What&apos;s included</h2>
                <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                  {service.features.map((f) => (
                    <li key={f} className="flex gap-3 rounded-lg border border-line bg-surface p-4 text-sm">
                      <span className="mt-1.5 size-1.5 shrink-0 bg-signal" />
                      {f}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <aside className="space-y-6">
            <Card className="keep-dark bg-ink p-8 text-paper">
              <h2 className="font-display text-xl font-bold">Interested in {service.title.toLowerCase()}?</h2>
              <p className="mt-3 text-sm leading-relaxed text-[#c9c9c3]">
                Send a short brief and we&apos;ll reply with questions and next steps.
              </p>
              <ButtonLink href={`/contact?service=${service.slug}`} className="mt-6 w-full">
                Send an inquiry <ArrowRight />
              </ButtonLink>
            </Card>
            <Card className="p-6">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-graphite">Other services</p>
              <ul className="mt-4 space-y-1">
                {others.map((o) => (
                  <li key={o.id}>
                    <Link href={`/services/${o.slug}`} className="flex min-h-10 items-center justify-between text-sm font-medium hover:text-signal-ink">
                      {o.title} <ArrowRight />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </aside>
        </Container>
      </section>
    </>
  );
}

export default function ServicePage({ params }: { params: Promise<Params> }) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <ServiceDetail params={params} />
    </Suspense>
  );
}
