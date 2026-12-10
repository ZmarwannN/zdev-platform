import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import { ArrowRight, ButtonLink, Card, Container, Eyebrow, SectionHeading } from "@/components/ui";
import { getFounder, getPortfolio } from "@/lib/content";

export const metadata: Metadata = {
  title: "Founder",
  description: "Meet the founder of Z.Dev: software engineer, system architect and entrepreneur.",
};

type LinkItem = { label: string; url: string };

export default async function FounderPage() {
  const [founder, projects] = await Promise.all([getFounder(), getPortfolio()]);
  if (!founder) {
    return (
      <Container className="py-24">
        <p className="text-graphite">The founder profile is being prepared.</p>
      </Container>
    );
  }
  const links = (founder.links as LinkItem[] | null) ?? [];

  return (
    <>
      <section className="border-b border-line py-16 sm:py-24">
        <Container className="grid items-center gap-12 lg:grid-cols-[1fr_1.3fr]">
          <div className="relative mx-auto w-full max-w-sm">
            <div className="absolute -bottom-4 -right-4 size-full rounded-card bg-signal" aria-hidden="true" />
            {founder.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={founder.photoUrl} alt={founder.name} className="relative aspect-[4/5] w-full rounded-card object-cover" />
            ) : (
              <div className="grid-bg relative flex aspect-[4/5] w-full flex-col items-center justify-center gap-3 rounded-card border border-line bg-surface">
                <svg viewBox="0 0 24 24" className="size-16 text-line-strong" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
                </svg>
                <span className="text-xs text-graphite">Professional photo coming soon</span>
              </div>
            )}
          </div>
          <div>
            <Eyebrow>Founder of Z.Dev</Eyebrow>
            <h1 className="mt-4 font-display text-5xl font-extrabold tracking-tight sm:text-6xl">{founder.name}</h1>
            <p className="mt-3 font-display text-xl font-semibold text-graphite">{founder.headline}</p>
            <p className="mt-6 max-w-xl text-lg leading-relaxed whitespace-pre-line">{founder.intro}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/contact">
                Work with me <ArrowRight />
              </ButtonLink>
              <ButtonLink href="#projects" variant="outline">
                See projects
              </ButtonLink>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-20">
        <Container className="grid gap-6 md:grid-cols-2">
          {founder.interests.length > 0 && (
            <Card className="p-8">
              <Eyebrow>Technical interests</Eyebrow>
              <ul className="mt-5 space-y-3">
                {founder.interests.map((i) => (
                  <li key={i} className="flex gap-3">
                    <span className="mt-2.5 size-1.5 shrink-0 bg-signal" />
                    {i}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {founder.philosophy && (
            <Card className="p-8">
              <Eyebrow>Development philosophy</Eyebrow>
              <p className="mt-5 leading-relaxed whitespace-pre-line">{founder.philosophy}</p>
            </Card>
          )}
        </Container>
      </section>

      {founder.skills.length > 0 && (
        <section className="border-y border-line bg-surface py-20">
          <Container>
            <SectionHeading eyebrow="Skills & technologies" title="Tools I build with" />
            <ul className="mt-10 flex flex-wrap gap-2">
              {founder.skills.map((s) => (
                <li key={s} className="rounded-lg border border-line bg-paper px-4 py-2 font-mono text-sm">
                  {s}
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      <section id="projects" className="scroll-mt-20 py-20">
        <Container>
          <SectionHeading eyebrow="Experience & project history" title="Projects I've led" />
          {projects.length ? (
            <ol className="mt-10 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
              {projects.map((p) => (
                <li key={p.id}>
                  <Link href={`/portfolio/${p.slug}`} className="group flex flex-wrap items-center gap-x-6 gap-y-2 p-6 hover:bg-paper">
                    <span className="font-display text-lg font-bold">{p.name}</span>
                    <span className="font-mono text-xs text-graphite">{p.category}</span>
                    <StatusBadge status={p.status} />
                    <ArrowRight className="ml-auto size-5 transition group-hover:translate-x-1" />
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-8 text-graphite">Projects will appear here soon.</p>
          )}
        </Container>
      </section>

      {founder.vision && (
        <section className="keep-dark bg-ink py-20 text-paper">
          <Container>
            <Eyebrow className="text-signal">Vision for Z.Dev</Eyebrow>
            <p className="mt-6 max-w-3xl font-display text-2xl font-bold leading-snug sm:text-3xl whitespace-pre-line">
              {founder.vision}
            </p>
          </Container>
        </section>
      )}

      <section className="py-20">
        <Container>
          <SectionHeading eyebrow="Contact" title="Let's talk about your project" />
          <ul className="mt-8 flex flex-wrap gap-3">
            {founder.email && (
              <li>
                <ButtonLink href={`mailto:${founder.email}`} variant="dark">
                  {founder.email}
                </ButtonLink>
              </li>
            )}
            {links.map((l) => (
              <li key={l.url}>
                <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-lg border border-line-strong bg-surface px-5 text-sm font-semibold hover:border-ink">
                  {l.label}
                </a>
              </li>
            ))}
            <li>
              <ButtonLink href="/contact">Send a project inquiry</ButtonLink>
            </li>
          </ul>
        </Container>
      </section>
    </>
  );
}
