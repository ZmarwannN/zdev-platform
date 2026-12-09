import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteForm } from "@/components/portal/delete-form";
import { PageBody, PageHeader } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { deletePortfolio, savePortfolio } from "../../actions";
import { PortfolioForm } from "../portfolio-form";

export default async function EditPortfolioPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("content.manage");
  const { id } = await params;
  const project = /^[0-9a-f-]{36}$/.test(id) ? await db.portfolioProject.findUnique({ where: { id } }) : null;
  if (!project) notFound();
  return (
    <PageBody>
      <PageHeader
        eyebrow="Portfolio"
        title={project.name}
        actions={
          project.published && (
            <Link href={`/portfolio/${project.slug}`} target="_blank" className="text-sm font-semibold underline underline-offset-4">
              View on website
            </Link>
          )
        }
      />
      <div className="mt-6 max-w-3xl space-y-6">
        <PortfolioForm action={savePortfolio.bind(null, project.id)} project={project} />
        <DeleteForm action={deletePortfolio.bind(null, project.id)} what="project" />
      </div>
    </PageBody>
  );
}
