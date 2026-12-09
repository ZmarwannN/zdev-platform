import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand } from "@/components/site/cta-band";
import { ServiceIcon } from "@/components/service-icon";
import { ArrowRight, Container, Eyebrow } from "@/components/ui";
import { getServices } from "@/lib/content";

export const metadata: Metadata = {
  title: "Services",
  description: "Websites, web apps, custom software, business systems, dashboards, APIs, automation, UI/UX and support.",
};

export default async function ServicesPage() {
  const services = await getServices();
  return (
    <>
      <section className="border-b border-line py-16 sm:py-24">
        <Container>
          <Eyebrow>Services</Eyebrow>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-extrabold tracking-tight text-balance sm:text-6xl">
            Everything it takes to build and run your software<span className="text-signal">.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-graphite">
            Pick one service or bring us the whole problem. Each engagement starts with understanding your goals.
          </p>
        </Container>
      </section>
      <section className="py-16 sm:py-20">
        <Container>
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {services.map((s, i) => (
              <li key={s.id}>
                <Link
                  href={`/services/${s.slug}`}
                  className="group grid items-center gap-4 p-6 transition hover:bg-paper sm:grid-cols-[3rem_1fr_1.4fr_auto] sm:gap-8 sm:p-8"
                >
                  <span className="font-mono text-sm text-graphite">{String(i + 1).padStart(2, "0")}</span>
                  <span className="flex items-center gap-4">
                    <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-paper group-hover:bg-signal">
                      <ServiceIcon name={s.icon} />
                    </span>
                    <span className="font-display text-xl font-bold">{s.title}</span>
                  </span>
                  <span className="text-sm leading-relaxed text-graphite">{s.summary}</span>
                  <ArrowRight className="hidden size-5 transition group-hover:translate-x-1 sm:block" />
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
