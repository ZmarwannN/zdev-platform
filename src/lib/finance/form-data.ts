import "server-only";
import { db } from "@/lib/db";

export async function invoiceFormData() {
  const [orgs, projects] = await Promise.all([
    db.clientOrganization.findMany({ where: { archivedAt: null }, orderBy: { companyName: "asc" }, select: { id: true, companyName: true } }),
    db.project.findMany({
      where: { archivedAt: null, organizationId: { not: null } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, publicId: true, organizationId: true, organization: { select: { companyName: true } } },
    }),
  ]);
  return { orgs, projects };
}
