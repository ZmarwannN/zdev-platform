import { z } from "zod";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const opt = <T extends z.ZodType>(s: T) => z.preprocess(blank, s.optional());

/** Splits a textarea into trimmed, non-empty lines (or comma-separated items). */
export const toList = (v: unknown, sep: "lines" | "commas" = "lines") =>
  typeof v === "string"
    ? v
        .split(sep === "lines" ? /\r?\n/ : /[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);

const webUrl = z.url({ protocol: /^https?$/, error: "Use a full link starting with https://" }).max(500);
const imageRef = z.union([webUrl, z.string().regex(/^\/[\w\-./]+$/, "Use a full https:// link or a /path")]);
const slug = z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes.").max(80);
const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const order = z.preprocess((v) => (v === "" || v == null ? 0 : Number(v)), z.number().int().min(0).max(9999));

export const portfolioSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(120),
  slug: opt(slug),
  category: z.string().trim().min(2, "Category is required.").max(60),
  overview: opt(z.string().trim().max(600)),
  problem: opt(z.string().trim().max(3000)),
  role: opt(z.string().trim().max(600)),
  technologies: z.preprocess((v) => toList(v, "commas"), z.array(z.string().max(40)).max(40)),
  features: z.preprocess((v) => toList(v), z.array(z.string().max(200)).max(30)),
  images: z.preprocess((v) => toList(v), z.array(imageRef).max(12)),
  liveUrl: opt(webUrl),
  repoUrl: opt(webUrl),
  status: opt(z.enum(["LIVE", "IN_DEVELOPMENT", "PROTOTYPE", "CONCEPT"])),
  featured: checkbox,
  published: checkbox,
  order,
});

export const serviceSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(80),
  slug: opt(slug),
  summary: z.string().trim().min(10, "Add a one-line summary.").max(240),
  description: z.string().trim().min(20, "Add a description.").max(5000),
  features: z.preprocess((v) => toList(v), z.array(z.string().max(160)).max(20)),
  icon: opt(z.enum(["globe", "app", "code", "layers", "chart", "database", "plug", "flow", "pen", "wrench"])),
  published: checkbox,
  order,
});

const linkLine = z.string().transform((line, ctx) => {
  const [label, url] = line.split("|").map((s) => s.trim());
  const parsed = webUrl.safeParse(url);
  if (!label || !parsed.success) {
    ctx.addIssue({ code: "custom", message: `Links must look like "LinkedIn | https://…" (got "${line}")` });
    return z.NEVER;
  }
  return { label: label.slice(0, 40), url: parsed.data };
});

export const founderSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(100),
  headline: z.string().trim().min(2).max(160),
  intro: z.string().trim().min(20, "Write a short introduction.").max(3000),
  philosophy: opt(z.string().trim().max(2000)),
  vision: opt(z.string().trim().max(2000)),
  interests: z.preprocess((v) => toList(v), z.array(z.string().max(120)).max(15)),
  skills: z.preprocess((v) => toList(v, "commas"), z.array(z.string().max(40)).max(60)),
  photoUrl: opt(imageRef),
  email: opt(z.email().max(200)),
  links: z.preprocess((v) => toList(v), z.array(linkLine).max(10)),
});

export const testimonialSchema = z.object({
  author: z.string().trim().min(2, "Author is required.").max(100),
  company: opt(z.string().trim().max(120)),
  quote: z.string().trim().min(10, "Add the quote.").max(1200),
  published: checkbox,
  order,
});

export const contactSettingsSchema = z.object({
  email: opt(z.email("Enter a valid email.").max(200)),
  phone: opt(z.string().trim().max(40)),
  whatsapp: opt(z.string().trim().max(40)),
  location: opt(z.string().trim().max(120)),
  socials: z.preprocess((v) => toList(v), z.array(linkLine).max(10)),
});

export const inquiryStatusSchema = z.object({ status: z.enum(["NEW", "CONTACTED", "CONVERTED", "CLOSED"]) });

export function firstError(error: z.ZodError) {
  const issue = error.issues[0];
  const field = issue.path[0];
  return field ? `${String(field)}: ${issue.message}` : issue.message;
}
