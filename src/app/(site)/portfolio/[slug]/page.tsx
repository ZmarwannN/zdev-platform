import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, ViewTransition } from "react";
import { CtaBand } from "@/components/site/cta-band";
import { StatusBadge } from "@/components/status-badge";
import { Card, Container, Eyebrow } from "@/components/ui";
import { getPortfolio, getPortfolioProject } from "@/lib/content";

type Params = { slug: string };

export async function generateStaticParams(): Promise<Params[]> {
  const projects = await getPortfolio();
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const p = await getPortfolioProject((await params).slug);
  return p ? { title: p.name, description: p.overview ?? undefined } : {};
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-graphite">{title}</h2>
      <div className="mt-3 text-base leading-relaxed">{children}</div>
    </div>
  );
}

async function ProjectDetail({ params }: { params: Promise<Params> }) {
  const p = await getPortfolioProject((await params).slug);
  if (!p) notFound();

  return (
    <>
      <section className="border-b border-line py-16 sm:py-20">
        <Container>
          <Link href="/portfolio" className="text-sm font-medium text-graphite hover:text-ink">
            ← All projects
          </Link>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Eyebrow>{p.category}</Eyebrow>
            <StatusBadge status={p.status} />
          </div>
          <h1 className="mt-4 max-w-4xl font-display text-4xl font-extrabold tracking-tight sm:text-6xl">{p.name}</h1>
          {p.overview && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-graphite">{p.overview}</p>}
        </Container>
      </section>

      <section className="py-16">
        <Container className="grid gap-10 lg:grid-cols-[1.6fr_1fr]">
          <div className="space-y-10">
            {p.images.length > 0 ? (
              <div className="grid gap-4">
                {p.images.map((src, i) => {
                  // eslint-disable-next-line @next/next/no-img-element
                  const img = <img src={src} alt={`${p.name} screenshot ${i + 1}`} className="w-full rounded-card border border-line" />;
                  return i === 0 ? (
                    <ViewTransition key={src} name={`cover-${p.slug}`} share="morph" default="none">
                      {img}
                    </ViewTransition>
                  ) : (
                    <div key={src} className="reveal">
                      {img}
                    </div>
                  );
                })}
              </div>
            ) : (
              <ViewTransition name={`cover-${p.slug}`} share="morph" default="none">
                <div className="grid-bg flex aspect-[16/9] items-center justify-center rounded-card border border-line bg-surface">
                  <span className="text-sm text-graphite">Screenshots coming soon</span>
                </div>
              </ViewTransition>
            )}
            {p.problem && <Block title="The problem">{p.problem}</Block>}
            {p.features.length > 0 && (
              <Block title="Key features">
                <ul className="grid gap-3 sm:grid-cols-2">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-3 rounded-lg border border-line bg-surface p-4 text-sm">
                      <span className="mt-1.5 size-1.5 shrink-0 bg-signal" />
                      {f}
                    </li>
                  ))}
                </ul>
              </Block>
            )}
          </div>
          <aside>
            <Card className="space-y-6 p-6 lg:sticky lg:top-24">
              <Block title="Status">
                {p.status ? <StatusBadge status={p.status} /> : <span className="text-graphite">To be confirmed</span>}
              </Block>
              {p.role && <Block title="My role">{p.role}</Block>}
              {p.technologies.length > 0 && (
                <Block title="Technologies">
                  <ul className="flex flex-wrap gap-2">
                    {p.technologies.map((t) => (
                      <li key={t} className="rounded-md border border-line bg-paper px-2.5 py-1 font-mono text-xs">
                        {t}
                      </li>
                    ))}
                  </ul>
                </Block>
              )}
              {(p.liveUrl || p.repoUrl) && (
                <Block title="Links">
                  <ul className="space-y-1 text-sm">
                    {p.liveUrl && (
                      <li>
                        <a href={p.liveUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4">
                          Visit live site
                        </a>
                      </li>
                    )}
                    {p.repoUrl && (
                      <li>
                        <a href={p.repoUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4">
                          Source code
                        </a>
                      </li>
                    )}
                  </ul>
                </Block>
              )}
            </Card>
          </aside>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}

export default function PortfolioProjectPage({ params }: { params: Promise<Params> }) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <ProjectDetail params={params} />
    </Suspense>
  );
}
