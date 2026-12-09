import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";

// Public-site read layer: returns only published CMS content.
// Tags let the dashboard (Phase 2) refresh pages right after an edit.

export async function getServices() {
  "use cache";
  cacheLife("hours");
  cacheTag("services");
  return db.service.findMany({ where: { published: true }, orderBy: { order: "asc" } });
}

export async function getService(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("services");
  return db.service.findFirst({ where: { slug, published: true } });
}

export async function getPortfolio() {
  "use cache";
  cacheLife("hours");
  cacheTag("portfolio");
  return db.portfolioProject.findMany({
    where: { published: true },
    orderBy: [{ featured: "desc" }, { order: "asc" }],
  });
}

export async function getPortfolioProject(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("portfolio");
  return db.portfolioProject.findFirst({ where: { slug, published: true } });
}

export async function getFounder() {
  "use cache";
  cacheLife("hours");
  cacheTag("founder");
  return db.founderProfile.findUnique({ where: { id: "founder" } });
}

export async function getTestimonials() {
  "use cache";
  cacheLife("hours");
  cacheTag("testimonials");
  return db.testimonial.findMany({ where: { published: true }, orderBy: { order: "asc" } });
}

export type ContactSettings = {
  email?: string;
  phone?: string;
  whatsapp?: string;
  location?: string;
  socials?: { label: string; url: string }[];
};

export async function getContactSettings(): Promise<ContactSettings> {
  "use cache";
  cacheLife("hours");
  cacheTag("settings");
  const row = await db.siteSetting.findUnique({ where: { key: "contact" } });
  return (row?.value as ContactSettings | null) ?? {};
}
