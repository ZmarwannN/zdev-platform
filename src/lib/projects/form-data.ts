import "server-only";
import { db } from "@/lib/db";

/** Choices for the project form: client companies and possible project leads. */
export async function projectFormData() {
  const [orgs, managers] = await Promise.all([
    db.clientOrganization.findMany({ where: { archivedAt: null }, orderBy: { companyName: "asc" }, select: { id: true, companyName: true } }),
    db.user.findMany({
      where: { role: { in: ["OWNER", "PROJECT_MANAGER"] }, status: { not: "DEACTIVATED" } },
      orderBy: { publicId: "asc" },
      select: { id: true, name: true, publicId: true },
    }),
  ]);
  return { orgs, managers };
}
