import { ArrowRight, ButtonLink, Container } from "@/components/ui";

export function CtaBand() {
  return (
    <section className="py-20">
      <Container>
        <div className="relative overflow-hidden keep-dark rounded-card bg-ink px-6 py-14 text-paper sm:px-12">
          <div className="absolute -right-10 -top-10 size-40 rotate-12 bg-signal/90" aria-hidden="true" />
          <div className="relative max-w-2xl">
            <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Have a system in mind?</h2>
            <p className="mt-4 text-lg text-[#c9c9c3]">
              Tell us what you need to build or fix. We&apos;ll come back with questions, a plan and an honest estimate.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/contact">
                Start a project <ArrowRight />
              </ButtonLink>
              <ButtonLink href="/portfolio" variant="outline" className="border-[#3a3a3a] bg-transparent text-paper hover:border-paper">
                See our work
              </ButtonLink>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
