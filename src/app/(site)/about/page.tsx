import type { Metadata } from "next";
import { CtaBand } from "@/components/site/cta-band";
import { Card, Container, Eyebrow, SectionHeading } from "@/components/ui";

export const metadata: Metadata = {
  title: "About Z.Dev",
  description: "Z.Dev is a technology startup building practical, innovative and scalable digital solutions.",
};

const values = [
  { title: "Practical first", body: "Software earns its place by solving a real problem for real people. We start there." },
  { title: "Built to last", body: "Maintainable code, sound architecture and documentation, so your system outlives its first version." },
  { title: "Honest communication", body: "Clear estimates, visible progress and straight answers, including when something is hard." },
  { title: "Security and care", body: "Your business data is treated with the same care as our own: protected, private and auditable." },
  { title: "Keep improving", body: "We learn from every project and keep refining our tools, process and craft." },
];

const goals = [
  "Become a trusted technology partner for small and growing businesses in the region and beyond.",
  "Build a library of proven modules for management, analytics and automation that speed up every project.",
  "Grow a skilled team of engineers and designers who share our standards.",
  "Develop our own software products alongside client work.",
];

export default function AboutPage() {
  return (
    <>
      <section className="border-b border-line py-16 sm:py-24">
        <Container>
          <Eyebrow>About Z.Dev</Eyebrow>
          <h1 className="mt-4 max-w-4xl font-display text-4xl font-extrabold tracking-tight text-balance sm:text-6xl">
            We build the digital systems growing companies run on<span className="text-signal">.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-graphite">
            Z.Dev is a software development and technology startup. We create websites, web applications, business
            management systems, dashboards and automation that turn day-to-day operations into clear, reliable software.
          </p>
        </Container>
      </section>

      <section className="py-20">
        <Container className="grid gap-6 md:grid-cols-2">
          <Card className="p-8 sm:p-10">
            <Eyebrow>Vision</Eyebrow>
            <p className="mt-4 font-display text-2xl font-bold leading-snug">
              Every business, whatever its size, running on software that fits it as well as the tools of the largest
              companies.
            </p>
          </Card>
          <Card className="p-8 sm:p-10">
            <Eyebrow>Mission</Eyebrow>
            <p className="mt-4 font-display text-2xl font-bold leading-snug">
              Design and engineer practical, secure and scalable solutions that save time, reveal what matters and help
              our clients grow.
            </p>
          </Card>
        </Container>
      </section>

      <section className="border-y border-line bg-surface py-20">
        <Container>
          <SectionHeading eyebrow="Values" title="What we hold ourselves to" />
          <div className="mt-12 grid gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-2 lg:grid-cols-5">
            {values.map((v, i) => (
              <div key={v.title} className="bg-surface p-6">
                <span className="font-mono text-xs text-signal-ink">0{i + 1}</span>
                <h3 className="mt-4 font-display text-lg font-bold">{v.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-graphite">{v.body}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-20">
        <Container className="grid gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Development philosophy" title="Understand the work, then write the code" />
            <div className="mt-6 space-y-4 text-base leading-relaxed text-graphite">
              <p>
                Good systems come from understanding how a business actually works: who does what, where information
                gets lost and which decisions need better data. We map that first.
              </p>
              <p>
                Then we build in small, reviewable steps with a modern, well-tested stack, so you see working software
                early and the foundation stays solid as features are added.
              </p>
            </div>
          </div>
          <div>
            <SectionHeading eyebrow="Long-term goals" title="Where Z.Dev is heading" />
            <ul className="mt-6 space-y-3">
              {goals.map((g) => (
                <li key={g} className="flex gap-3 text-base leading-relaxed">
                  <span className="mt-2.5 size-1.5 shrink-0 bg-signal" />
                  {g}
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
