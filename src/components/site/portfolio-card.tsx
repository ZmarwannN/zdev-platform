import Link from "next/link";
import { ViewTransition } from "react";
import { StatusBadge } from "@/components/status-badge";
import { ArrowRight } from "@/components/ui";
import type { PortfolioProject } from "@/generated/prisma/client";

export function PortfolioCard({ project }: { project: PortfolioProject }) {
  const cover = project.images[0];
  return (
    <Link
      href={`/portfolio/${project.slug}`}
      className="lift group flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface hover:border-ink"
    >
      <ViewTransition name={`cover-${project.slug}`} share="morph" default="none">
      <div className="grid-bg relative aspect-[16/10] overflow-hidden border-b border-line bg-paper">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="font-display text-5xl font-extrabold tracking-tight text-line-strong">
              {project.name.split(" ")[0]}
            </span>
          </div>
        )}
      </div>
      </ViewTransition>
      <div className="flex flex-1 flex-col gap-3 p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-graphite">{project.category}</span>
          <StatusBadge status={project.status} />
        </div>
        <h3 className="font-display text-xl font-extrabold tracking-tight">{project.name}</h3>
        {project.overview && <p className="line-clamp-3 text-sm leading-relaxed text-graphite">{project.overview}</p>}
        <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-sm font-semibold group-hover:text-signal-ink">
          View project <ArrowRight />
        </span>
      </div>
    </Link>
  );
}
