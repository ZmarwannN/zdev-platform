import { z } from "zod";
import { toList } from "./content";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const opt = <T extends z.ZodType>(s: T) => z.preprocess(blank, s.optional());
const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Enter a valid email address." }).max(200));

const name = z.string().trim().min(2, "Name is required.").max(120);
const date = opt(z.iso.date({ error: "Use a valid date." }));
// Typed as a decimal amount (e.g. 45 or 45.50), stored in minor units.
const money = opt(
  z.preprocess(
    (v) => (typeof v === "string" ? Number(v.replace(/,/g, "")) : v),
    z.number({ error: "Enter a number." }).min(0).max(100000).transform((n) => Math.round(n * 100)),
  ),
);

export const STAFF_ROLES = ["PROJECT_MANAGER", "DEVELOPER"] as const;

const employeeFields = {
  name,
  role: z.enum(STAFF_ROLES, { error: "Choose a role." }),
  title: opt(z.string().trim().max(80)),
  department: opt(z.string().trim().max(80)),
  skills: z.preprocess((v) => toList(v, "commas"), z.array(z.string().max(40)).max(40)),
  phone: opt(z.string().trim().max(40)),
  startDate: date,
  hourlyRate: money,
};

// Left empty, the server generates one. Length and breach checks happen in the action.
const tempPassword = opt(z.string().trim().max(128));

export const addEmployeeSchema = z.object({ ...employeeFields, email: emailField, tempPassword });
export const updateEmployeeSchema = z.object(employeeFields);

export const addClientSchema = z
  .object({
    name,
    email: emailField,
    tempPassword,
    jobTitle: opt(z.string().trim().max(80)),
    organizationId: opt(z.uuid()),
    companyName: opt(z.string().trim().min(2).max(120)),
    industry: opt(z.string().trim().max(80)),
    isPrimary: checkbox,
  })
  .refine((d) => d.organizationId || d.companyName, {
    message: "Choose an existing company or enter a new company name.",
    path: ["companyName"],
  });

export const updateClientContactSchema = z.object({
  name,
  jobTitle: opt(z.string().trim().max(80)),
  isPrimary: checkbox,
});

export const organizationSchema = z.object({
  companyName: z.string().trim().min(2, "Company name is required.").max(120),
  industry: opt(z.string().trim().max(80)),
  billingAddress: opt(z.string().trim().max(400)),
  taxId: opt(z.string().trim().max(60)),
});

export const newPasswordSchema = z
  .object({ password: z.string().max(256), confirm: z.string().max(256), token: z.string().min(10).max(100) })
  .refine((d) => d.password === d.confirm, { message: "The passwords don't match.", path: ["confirm"] });

export const forgotPasswordSchema = z.object({ email: emailField });

export const choosePasswordSchema = z
  .object({ password: z.string().max(256), confirm: z.string().max(256) })
  .refine((d) => d.password === d.confirm, { message: "The passwords don't match.", path: ["confirm"] });
