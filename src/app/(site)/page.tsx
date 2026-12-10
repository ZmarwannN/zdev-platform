import Link from "next/link";
import { CtaBand } from "@/components/site/cta-band";
import { PortalAccessCard } from "@/components/site/portal-access";
import { PortfolioCard } from "@/components/site/portfolio-card";
import { SystemPanel } from "@/components/site/system-panel";
import { ServiceIcon } from "@/components/service-icon";
import { ArrowRight, ButtonLink, Card, Container, Eyebrow, SectionHeading } from "@/components/ui";
import { getPortfolio, getServices, getTestimonials } from "@/lib/content";

const reasons = [
  {
    title: "Built around how you work",
    body: "We map your real workflows first, then design the system around them, not the other way round.",
  },
  {
    title: "Engineered to grow",
    body: "Clean architecture, typed code and a proper database, so new modules plug in without a rewrite.",
  },
  {
    title: "Secure by default",
    body: "Role-based access enforced on the server, audit trails and safe handling of your business data.",
  },
  {
    title: "You always see progress",
    body: "Clear milestones, a client portal and direct communication with the people building your product.",
  },
];

const process = [
  { step: "01", title: "Discover", body: "We learn your goals, users and current process, and define what success looks like." },
  { step: "02", title: "Plan", body: "Scope, architecture, milestones and a proposal you can approve with confidence." },
  { step: "03", title: "Design & build", body: "Interface design and development in short cycles you can review as we go." },
  { step: "04", title: "Test & launch", body: "Quality checks, security review and a smooth deployment to production." },
  { step: "05", title: "Support", body: "Maintenance, improvements and technical support after go-live." },
];

export default async function HomePage() {
  const [services, portfolio, testimonials] = await Promise.all([getServices(), getPortfolio(), getTestimonials()]);
  const featured = portfolio.filter((p) => p.featured).slice(0, 3);
  const work = featured.length ? featured : portfolio.slice(0, 3);

  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="grid-bg absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden="true" />
        <Container className="relative grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-[1.15fr_1fr]">
          <div className="animate-rise">
            <Eyebrow>Software development studio</Eyebrow>
            <h1 className="mt-4 font-display text-5xl font-extrabold leading-[1.02] tracking-tight text-balance sm:text-6xl lg:text-7xl">
              Software that runs your business<span className="text-signal">.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-graphite">
              Z.Dev designs and builds websites, web applications, business management systems, dashboards and
              automation, practical software that scales with your company.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/contact">
                Start a project <ArrowRight />
              </ButtonLink>
              <ButtonLink href="/portfolio" variant="outline">
                See our work
              </ButtonLink>
            </div>
            <PortalAccessCard className="mt-8" />
          </div>
          <SystemPanel />
        </Container>
      </section>

      <section className="py-20 sm:py-24">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading
              eyebrow="What we do"
              title="From a company website to the system behind it"
              lead="One team for the public face of your business and the tools that run it."
            />
            <Link href="/services" className="inline-flex items-center gap-1.5 text-sm font-semibold hover:text-signal-ink">
              All services <ArrowRight />
            </Link>
          </div>
          <div className="reveal mt-12 grid gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {services.slice(0, 6).map((s) => (
              <Link key={s.id} href={`/services/${s.slug}`} className="group bg-surface p-7 transition hover:bg-paper">
                <span className="inline-flex size-11 items-center justify-center rounded-lg bg-paper text-ink group-hover:bg-signal">
                  <ServiceIcon name={s.icon} />
                </span>
                <h3 className="mt-5 font-display text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-graphite">{s.summary}</p>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {work.length > 0 && (
        <section className="border-y border-line bg-surface py-20 sm:py-24">
          <Container>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <SectionHeading eyebrow="Selected work" title="Systems we're building" />
              <Link href="/portfolio" className="inline-flex items-center gap-1.5 text-sm font-semibold hover:text-signal-ink">
                Full portfolio <ArrowRight />
              </Link>
            </div>
            <div className="reveal mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {work.map((p) => (
                <PortfolioCard key={p.id} project={p} />
              ))}
            </div>
          </Container>
        </section>
      )}

      <section className="py-20 sm:py-24">
        <Container className="reveal grid gap-12 lg:grid-cols-[1fr_1.4fr]">
          <SectionHeading
            eyebrow="Why Z.Dev"
            title="A technical partner, not just a vendor"
            lead="We care about what happens after launch: whether your team uses the system and whether it keeps up as you grow."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            {reasons.map((r) => (
              <Card key={r.title} className="lift p-6">
                <div className="h-1 w-8 bg-signal" />
                <h3 className="mt-5 font-display text-lg font-bold">{r.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-graphite">{r.body}</p>
              </Card>
            ))}
          </div>
        </Container>
      </section>

      <section className="keep-dark bg-ink py-20 text-paper sm:py-24">
        <Container>
          <Eyebrow className="text-signal">How we work</Eyebrow>
          <h2 className="mt-3 max-w-2xl font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            A clear process from first call to long-term support
          </h2>
          <ol className="reveal mt-12 grid gap-px overflow-hidden rounded-card bg-[#2a2a2a] md:grid-cols-5">
            {process.map((p) => (
              <li key={p.step} className="group bg-ink p-6 transition-colors hover:bg-[#1a1a1a]">
                <span className="font-mono text-sm text-signal transition-transform group-hover:translate-x-1 inline-block">{p.step}</span>
                <h3 className="mt-4 font-display text-lg font-bold">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#b8b8b2]">{p.body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {testimonials.length > 0 && (
        <section className="py-20 sm:py-24">
          <Container>
            <SectionHeading eyebrow="Clients" title="What clients say" />
            <div className="reveal mt-12 grid gap-6 md:grid-cols-2">
              {testimonials.map((t) => (
                <figure key={t.id} className="rounded-card border border-line bg-surface p-8">
                  <blockquote className="text-lg leading-relaxed">&ldquo;{t.quote}&rdquo;</blockquote>
                  <figcaption className="mt-6 text-sm">
                    <span className="font-semibold">{t.author}</span>
                    {t.company && <span className="text-graphite"> · {t.company}</span>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </Container>
        </section>
      )}

      <CtaBand />
    </>
  );
}
