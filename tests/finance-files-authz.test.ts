/**
 * Forged calls for finance, files and notifications: money stays with the
 * owner, clients see only their company's sent invoices and shared files,
 * and nobody reads someone else's notifications.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createSession } from "@/lib/auth/session-store";
import { cleanupTestUsers, makeUser, testDb } from "./helpers";

let cookieValue: string | undefined;
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieValue && name === "zdev_session" ? { name, value: cookieValue } : undefined),
    set: () => {},
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.12" }),
}));
vi.mock("next/cache", () => ({ updateTag: () => {}, cacheLife: () => {}, cacheTag: () => {}, io: async () => {}, refresh: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/lib/db", () => ({ db: testDb }));
vi.mock("@/lib/content", () => ({ getContactSettings: async () => ({}) }));
let seq = 0;
vi.mock("@/lib/ids", () => ({ nextPublicId: async (_tx: unknown, kind: string) => `TEST-${kind}-${Date.now()}-${++seq}` }));

const fin = await import("@/app/portal/finance/actions");
const files = await import("@/app/portal/projects/file-actions");
const notes = await import("@/app/portal/notifications/actions");
const download = await import("@/app/portal/files/[id]/route");
const { loadInvoiceFor } = await import("@/lib/finance/queries");
const { getCurrentUser, AuthorizationError } = await import("@/lib/auth/dal");

const idle = { status: "idle" } as const;
const fd = (o: Record<string, string | File>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.append(k, v);
  return f;
};
const ORG = "FinAuthz Co";
const denied = (p: Promise<unknown>) => expect(p).rejects.toBeInstanceOf(AuthorizationError);
type U = Awaited<ReturnType<typeof makeUser>>;
let owner: U, pm: U, dev: U, clientA: U, clientB: U;
let orgA: string, orgB: string, projectId: string;

async function as(u: U | null) {
  cookieValue = u ? (await createSession(testDb, u.id)).token : undefined;
}
const invoiceForm = (extra: Record<string, string> = {}) =>
  fd({ organizationId: orgA, currency: "usd", dueDate: "2027-01-31", taxRate: "10", item_description: "Design work", item_quantity: "10", item_price: "50", ...extra });

beforeAll(async () => {
  [owner, pm, dev, clientA, clientB] = await Promise.all([makeUser("OWNER"), makeUser("PROJECT_MANAGER"), makeUser("DEVELOPER"), makeUser("CLIENT"), makeUser("CLIENT")]);
  orgA = (await testDb.clientOrganization.create({ data: { companyName: `${ORG} A` } })).id;
  orgB = (await testDb.clientOrganization.create({ data: { companyName: `${ORG} B` } })).id;
  await testDb.clientContact.create({ data: { userId: clientA.id, organizationId: orgA } });
  await testDb.clientContact.create({ data: { userId: clientB.id, organizationId: orgB } });
  projectId = (await testDb.project.create({ data: { publicId: `TEST-PRJ-${Date.now()}-f`, name: "Files project", organizationId: orgA, managerId: pm.id, members: { create: { userId: dev.id } } } })).id;
});
beforeEach(() => {
  cookieValue = undefined;
});
afterAll(async () => {
  await testDb.invoice.deleteMany({ where: { organization: { companyName: { startsWith: ORG } } } });
  await testDb.file.deleteMany({ where: { project: { publicId: { startsWith: "TEST-" } } } });
  await testDb.project.deleteMany({ where: { publicId: { startsWith: "TEST-" } } });
  await testDb.notification.deleteMany({ where: { user: { publicId: { startsWith: "TEST-" } } } });
  await testDb.clientContact.deleteMany({ where: { organization: { companyName: { startsWith: ORG } } } });
  await cleanupTestUsers();
  await testDb.clientOrganization.deleteMany({ where: { companyName: { startsWith: ORG } } });
  await testDb.$disconnect();
});

async function ownerCreatesInvoice() {
  await as(owner);
  const r = await fin.saveInvoice(null, idle, invoiceForm()).catch((e) => e);
  expect(r.message).toBe("NEXT_REDIRECT");
  return r.url.split("/").pop().split("?")[0] as string;
}

describe("finance", () => {
  it("only the owner can create invoices, record payments or add expenses", async () => {
    for (const u of [pm, dev, clientA]) {
      await as(u);
      await denied(fin.saveInvoice(null, idle, invoiceForm()));
      await denied(fin.saveExpense(idle, fd({ category: "Other", amount: "5", currency: "USD", spentAt: "2026-12-01" })));
    }
    const id = await ownerCreatesInvoice();
    await as(pm);
    await denied(fin.sendInvoice(id));
    await denied(fin.recordPayment(id, idle, fd({ amount: "1", paidAt: "2026-12-01" })));
  });

  it("computes the total on the server and numbers it only when sent", async () => {
    const id = await ownerCreatesInvoice();
    const draft = await testDb.invoice.findUniqueOrThrow({ where: { id } });
    expect(draft).toMatchObject({ status: "DRAFT", total: 55000, taxRateBp: 1000, currency: "USD" });
    expect(draft.publicId.startsWith("DRAFT-")).toBe(true);

    // Clients never see drafts, even by id.
    await as(clientA);
    expect(await loadInvoiceFor((await getCurrentUser())!, id)).toBeNull();

    await as(owner);
    expect(await fin.sendInvoice(id)).toMatchObject({ status: "success" });
    const sent = await testDb.invoice.findUniqueOrThrow({ where: { id } });
    expect(sent.status).toBe("SENT");
    expect(sent.publicId).toMatch(/^TEST-invoice-/);
    expect(await fin.sendInvoice(id)).toMatchObject({ status: "error" });
    expect(await testDb.notification.count({ where: { userId: clientA.id, type: "invoice.sent" } })).toBe(1);
    expect(await testDb.notification.count({ where: { userId: clientB.id } })).toBe(0);

    // Sent invoices are read-only.
    expect(await fin.saveInvoice(id, idle, invoiceForm())).toMatchObject({ status: "error" });

    // Now the right client can read it, the other can't.
    await as(clientA);
    expect((await loadInvoiceFor((await getCurrentUser())!, id))?.inv.id).toBe(id);
    await as(clientB);
    expect(await loadInvoiceFor((await getCurrentUser())!, id)).toBeNull();
    await as(dev);
    expect(await loadInvoiceFor((await getCurrentUser())!, id)).toBeNull();
  });

  it("tracks payments, refuses overpayment, and blocks voiding paid invoices", async () => {
    const id = await ownerCreatesInvoice();
    await fin.sendInvoice(id);
    expect(await fin.recordPayment(id, idle, fd({ amount: "600", paidAt: "2026-12-05" }))).toMatchObject({ status: "error" });
    expect(await fin.recordPayment(id, idle, fd({ amount: "200", paidAt: "2026-12-05" }))).toMatchObject({ status: "success" });
    expect((await testDb.invoice.findUniqueOrThrow({ where: { id } })).status).toBe("PARTIALLY_PAID");
    expect(await fin.recordPayment(id, idle, fd({ amount: "350", paidAt: "2026-12-06" }))).toMatchObject({ status: "success" });
    expect((await testDb.invoice.findUniqueOrThrow({ where: { id } })).status).toBe("PAID");
    expect(await fin.voidInvoice(id, idle, fd({ confirm: "on" }))).toMatchObject({ status: "error" });
    const p = await testDb.payment.findFirstOrThrow({ where: { invoiceId: id, amount: 35000 } });
    await fin.deletePayment(p.id);
    expect((await testDb.invoice.findUniqueOrThrow({ where: { id } })).status).toBe("PARTIALLY_PAID");
  });

  it("refuses a project from another client on the invoice", async () => {
    await as(owner);
    const other = await testDb.project.create({ data: { publicId: `TEST-PRJ-${Date.now()}-o`, name: "B project", organizationId: orgB } });
    expect(await fin.saveInvoice(null, idle, invoiceForm({ projectId: other.id }))).toMatchObject({ status: "error" });
  });
});

describe("files", () => {
  const pdf = (name = "brief.pdf") => new File([new Uint8Array([37, 80, 68, 70])], name, { type: "application/pdf" });
  const get = async (id: string) => download.GET(new Request(`http://localhost/portal/files/${id}`), { params: Promise.resolve({ id }) });

  it("keeps internal files from the client and other companies", async () => {
    await as(dev);
    expect(await files.uploadProjectFile(projectId, idle, fd({ file: pdf("internal.pdf") }))).toMatchObject({ status: "success" });
    await as(pm);
    expect(await files.uploadProjectFile(projectId, idle, fd({ file: pdf("shared.pdf"), visibility: "CLIENT" }))).toMatchObject({ status: "success" });
    const internal = await testDb.file.findFirstOrThrow({ where: { projectId, name: "internal.pdf" } });
    const shared = await testDb.file.findFirstOrThrow({ where: { projectId, name: "shared.pdf" } });
    expect(internal.visibility).toBe("INTERNAL");

    await as(clientA);
    expect((await get(shared.id)).status).toBe(200);
    expect((await get(internal.id)).status).toBe(404);
    const res = await get(shared.id);
    expect(res.headers.get("content-disposition")).toMatch(/^attachment;/);
    expect(res.headers.get("content-type")).toBe("application/octet-stream");

    await as(clientB);
    expect((await get(shared.id)).status).toBe(404);
    await as(null);
    expect((await get(shared.id)).status).toBe(401);
    expect(await testDb.notification.count({ where: { userId: clientA.id, type: "file.shared" } })).toBe(1);
  });

  it("refuses disallowed types and uploads from outsiders, and limits deletion", async () => {
    await as(dev);
    expect(await files.uploadProjectFile(projectId, idle, fd({ file: new File(["<script>"], "x.html", { type: "text/html" }) }))).toMatchObject({ status: "error" });
    await as(clientB);
    await denied(files.uploadProjectFile(projectId, idle, fd({ file: pdf() })));
    // A client's upload is always shared, never internal.
    await as(clientA);
    await files.uploadProjectFile(projectId, idle, fd({ file: pdf("from-client.pdf"), visibility: "INTERNAL" }));
    const fromClient = await testDb.file.findFirstOrThrow({ where: { projectId, name: "from-client.pdf" } });
    expect(fromClient.visibility).toBe("CLIENT");
    // The developer can't delete the PM's file.
    const pmFile = await testDb.file.findFirstOrThrow({ where: { projectId, name: "shared.pdf" } });
    await as(dev);
    await denied(files.deleteProjectFile(pmFile.id));
  });
});

describe("notifications", () => {
  it("can't be opened by anyone but their owner", async () => {
    const n = await testDb.notification.create({ data: { userId: clientA.id, type: "x", title: "Private", link: "/portal/invoices" } });
    await as(clientB);
    await expect(notes.openNotification(n.id)).rejects.toMatchObject({ url: "/portal/notifications" });
    expect((await testDb.notification.findUniqueOrThrow({ where: { id: n.id } })).readAt).toBeNull();
    await as(clientA);
    await expect(notes.openNotification(n.id)).rejects.toMatchObject({ url: "/portal/invoices" });
    expect((await testDb.notification.findUniqueOrThrow({ where: { id: n.id } })).readAt).not.toBeNull();
  });

  it("only follows internal links", async () => {
    const n = await testDb.notification.create({ data: { userId: clientA.id, type: "x", title: "Odd", link: "https://evil.example" } });
    await as(clientA);
    await expect(notes.openNotification(n.id)).rejects.toMatchObject({ url: "/portal/notifications" });
  });
});
