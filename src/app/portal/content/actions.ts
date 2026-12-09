"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { audit } from "@/lib/audit";
import { authorize } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { fail, type FormState, ok } from "@/lib/form-state";
import { requestMeta } from "@/lib/request";
import {
  contactSettingsSchema,
  firstError,
  founderSchema,
  inquiryStatusSchema,
  portfolioSchema,
  serviceSchema,
  slugify,
  testimonialSchema,
} from "@/lib/validation/content";

// Every action re-checks permission on the server; the UI hiding a button is not security.

const isUniqueError = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

// ── Portfolio ──
export async function savePortfolio(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("content.manage");
  const parsed = portfolioSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { ip } = await requestMeta();
  const data = { ...parsed.data, slug: parsed.data.slug ?? slugify(parsed.data.name), status: parsed.data.status ?? null };
  const optionalNulls = { overview: data.overview ?? null, problem: data.problem ?? null, role: data.role ?? null, liveUrl: data.liveUrl ?? null, repoUrl: data.repoUrl ?? null };

  let savedId = id;
  try {
    if (id) {
      const before = await db.portfolioProject.findUniqueOrThrow({ where: { id } });
      const after = await db.portfolioProject.update({ where: { id }, data: { ...data, ...optionalNulls } });
      await audit(db, { actorId: me.id, action: "portfolio.update", entityType: "PortfolioProject", entityId: id, before, after, ip });
    } else {
      const created = await db.portfolioProject.create({ data: { ...data, ...optionalNulls } });
      savedId = created.id;
      await audit(db, { actorId: me.id, action: "portfolio.create", entityType: "PortfolioProject", entityId: created.id, after: created, ip });
    }
  } catch (e) {
    if (isUniqueError(e)) return fail("Another project already uses that URL slug.");
    throw e;
  }
  updateTag("portfolio");
  if (!id) redirect(`/portal/content/portfolio/${savedId}?created=1`);
  return ok("Saved. The website is updated.");
}

export async function deletePortfolio(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("content.manage");
  if (formData.get("confirm") !== "on") return fail("Tick the box to confirm deletion.");
  const before = await db.portfolioProject.delete({ where: { id } });
  await audit(db, { actorId: me.id, action: "portfolio.delete", entityType: "PortfolioProject", entityId: id, before, ip: (await requestMeta()).ip });
  updateTag("portfolio");
  redirect("/portal/content/portfolio");
}

// ── Services ──
export async function saveService(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("content.manage");
  const parsed = serviceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { ip } = await requestMeta();
  const data = { ...parsed.data, slug: parsed.data.slug ?? slugify(parsed.data.title), icon: parsed.data.icon ?? null };
  let savedId = id;
  try {
    if (id) {
      const before = await db.service.findUniqueOrThrow({ where: { id } });
      const after = await db.service.update({ where: { id }, data });
      await audit(db, { actorId: me.id, action: "service.update", entityType: "Service", entityId: id, before, after, ip });
    } else {
      const created = await db.service.create({ data });
      savedId = created.id;
      await audit(db, { actorId: me.id, action: "service.create", entityType: "Service", entityId: created.id, after: created, ip });
    }
  } catch (e) {
    if (isUniqueError(e)) return fail("Another service already uses that URL slug.");
    throw e;
  }
  updateTag("services");
  if (!id) redirect(`/portal/content/services/${savedId}?created=1`);
  return ok("Saved. The website is updated.");
}

export async function deleteService(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("content.manage");
  if (formData.get("confirm") !== "on") return fail("Tick the box to confirm deletion.");
  const before = await db.service.delete({ where: { id } });
  await audit(db, { actorId: me.id, action: "service.delete", entityType: "Service", entityId: id, before, ip: (await requestMeta()).ip });
  updateTag("services");
  redirect("/portal/content/services");
}

// ── Founder ──
export async function saveFounder(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("content.manage");
  const parsed = founderSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const d = parsed.data;
  const data = {
    ...d,
    philosophy: d.philosophy ?? null,
    vision: d.vision ?? null,
    photoUrl: d.photoUrl ?? null,
    email: d.email ?? null,
    links: d.links,
  };
  const before = await db.founderProfile.findUnique({ where: { id: "founder" } });
  const after = await db.founderProfile.upsert({ where: { id: "founder" }, update: data, create: { id: "founder", ...data } });
  await audit(db, { actorId: me.id, action: "founder.update", entityType: "FounderProfile", entityId: "founder", before, after, ip: (await requestMeta()).ip });
  updateTag("founder");
  return ok("Saved. The founder page is updated.");
}

// ── Testimonials ──
export async function saveTestimonial(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("content.manage");
  const parsed = testimonialSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const data = { ...parsed.data, company: parsed.data.company ?? null };
  const { ip } = await requestMeta();
  if (id) {
    const before = await db.testimonial.findUniqueOrThrow({ where: { id } });
    const after = await db.testimonial.update({ where: { id }, data });
    await audit(db, { actorId: me.id, action: "testimonial.update", entityType: "Testimonial", entityId: id, before, after, ip });
  } else {
    const created = await db.testimonial.create({ data });
    await audit(db, { actorId: me.id, action: "testimonial.create", entityType: "Testimonial", entityId: created.id, after: created, ip });
    updateTag("testimonials");
    redirect(`/portal/content/testimonials/${created.id}?created=1`);
  }
  updateTag("testimonials");
  return ok("Saved.");
}

export async function deleteTestimonial(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("content.manage");
  if (formData.get("confirm") !== "on") return fail("Tick the box to confirm deletion.");
  const before = await db.testimonial.delete({ where: { id } });
  await audit(db, { actorId: me.id, action: "testimonial.delete", entityType: "Testimonial", entityId: id, before, ip: (await requestMeta()).ip });
  updateTag("testimonials");
  redirect("/portal/content/testimonials");
}

// ── Company settings ──
export async function saveContactSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("settings.manage");
  const parsed = contactSettingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const value = JSON.parse(JSON.stringify(parsed.data)) as Prisma.InputJsonValue;
  const before = await db.siteSetting.findUnique({ where: { key: "contact" } });
  await db.siteSetting.upsert({ where: { key: "contact" }, update: { value }, create: { key: "contact", value } });
  await audit(db, { actorId: me.id, action: "settings.contact.update", entityType: "SiteSetting", entityId: "contact", before: before?.value, after: value, ip: (await requestMeta()).ip });
  updateTag("settings");
  return ok("Saved. Contact details on the website are updated.");
}

// ── Inquiries ──
export async function setInquiryStatus(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await authorize("inquiries.manage");
  const parsed = inquiryStatusSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Choose a valid status.");
  const before = await db.inquiry.findUniqueOrThrow({ where: { id }, select: { status: true } });
  await db.inquiry.update({ where: { id }, data: { status: parsed.data.status, updatedById: me.id } });
  await audit(db, { actorId: me.id, action: "inquiry.status", entityType: "Inquiry", entityId: id, before, after: parsed.data, ip: (await requestMeta()).ip });
  return ok("Status updated.");
}
