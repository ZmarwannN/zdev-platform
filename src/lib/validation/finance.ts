import { z } from "zod";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const opt = <T extends z.ZodType>(s: T) => z.preprocess(blank, s.optional());
const date = opt(z.iso.date({ error: "Use a valid date." }));
const money = (label: string) =>
  z.preprocess(
    (v) => (typeof v === "string" ? Number(v.replace(/,/g, "")) : v),
    z.number({ error: `Enter ${label} as a number.` }).min(0).max(100_000_000).transform((n) => Math.round(n * 100)),
  );
const currency = z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().toUpperCase() : "USD"), z.string().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code."));

export const invoiceItemSchema = z.object({
  description: z.string().trim().min(1, "Each line needs a description.").max(300),
  quantity: z.coerce.number({ error: "Quantity must be a number." }).positive("Quantity must be more than 0.").max(100000),
  unitPrice: money("the unit price"),
});

export const invoiceSchema = z
  .object({
    organizationId: z.uuid({ error: "Choose the client company." }),
    projectId: opt(z.uuid()),
    currency,
    issueDate: date,
    dueDate: date,
    taxRate: z.preprocess((v) => (v === "" || v == null ? 0 : Number(v)), z.number({ error: "Tax must be a number." }).min(0).max(100)),
    notes: opt(z.string().trim().max(2000)),
  })
  .refine((d) => !d.issueDate || !d.dueDate || d.issueDate <= d.dueDate, { message: "The due date is before the issue date.", path: ["dueDate"] });

/** Reads the repeated item_* fields of the invoice form, skipping empty rows. */
export function readItems(fd: FormData) {
  const desc = fd.getAll("item_description").map(String);
  const qty = fd.getAll("item_quantity").map(String);
  const price = fd.getAll("item_price").map(String);
  const rows = desc
    .map((d, i) => ({ description: d, quantity: qty[i] ?? "", unitPrice: price[i] ?? "" }))
    .filter((r) => r.description.trim() || r.unitPrice.trim());
  return z.array(invoiceItemSchema).min(1, "Add at least one line.").max(50, "Up to 50 lines.").safeParse(rows);
}

export const paymentSchema = z.object({
  amount: money("the amount").refine((n) => n > 0, "Enter an amount above 0."),
  paidAt: z.iso.date({ error: "Enter the payment date." }),
  method: opt(z.string().trim().max(60)),
  reference: opt(z.string().trim().max(120)),
});

export const expenseSchema = z.object({
  category: z.string().trim().min(2, "Choose or type a category.").max(60),
  description: opt(z.string().trim().max(500)),
  amount: money("the amount").refine((n) => n > 0, "Enter an amount above 0."),
  currency,
  spentAt: z.iso.date({ error: "Enter the date." }),
  projectId: opt(z.uuid()),
});

export const EXPENSE_CATEGORIES = ["Software & hosting", "Contractors", "Equipment", "Marketing", "Travel", "Office", "Fees & taxes", "Other"];
