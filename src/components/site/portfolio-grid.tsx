"use client";

import { useState } from "react";
import { PortfolioCard } from "@/components/site/portfolio-card";
import type { PortfolioProject } from "@/generated/prisma/client";

export function PortfolioGrid({ projects }: { projects: PortfolioProject[] }) {
  const categories = ["All", ...Array.from(new Set(projects.map((p) => p.category)))];
  const [active, setActive] = useState("All");
  const shown = active === "All" ? projects : projects.filter((p) => p.category === active);

  return (
    <>
      <div role="group" aria-label="Filter by category" className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={active === c}
            onClick={() => setActive(c)}
            className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition ${
              active === c ? "border-ink bg-ink text-paper" : "border-line-strong bg-surface hover:border-ink"
            }`}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {shown.map((p) => (
          <PortfolioCard key={p.id} project={p} />
        ))}
      </div>
    </>
  );
}
