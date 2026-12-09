import type { Metadata } from "next";
import { CtaBand } from "@/components/site/cta-band";
import { PortfolioGrid } from "@/components/site/portfolio-grid";
import { Container, Eyebrow } from "@/components/ui";
import { getPortfolio } from "@/lib/content";

export const metadata: Metadata = {
  title: "Portfolio",
  description: "Business systems, dashboards and web applications designed and built by Z.Dev.",
};

export default async function PortfolioPage() {
  const projects = await getPortfolio();
  return (
    <>
      <section className="border-b border-line py-16 sm:py-24">
        <Container>
          <Eyebrow>Portfolio</Eyebrow>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-extrabold tracking-tight text-balance sm:text-6xl">
            Work in progress and in production<span className="text-signal">.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-graphite">
            Each project is labelled as live, in development, a prototype or a concept, so you know exactly where it
            stands.
          </p>
        </Container>
      </section>
      <section className="py-16">
        <Container>
          {projects.length ? (
            <PortfolioGrid projects={projects} />
          ) : (
            <p className="text-graphite">Projects will appear here soon.</p>
          )}
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
