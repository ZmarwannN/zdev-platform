import { PageBody, PageHeader } from "@/components/portal/page";
import { requirePagePermission } from "@/lib/auth/dal";
import { savePortfolio } from "../../actions";
import { PortfolioForm } from "../portfolio-form";

export const metadata = { title: "New project" };

export default async function NewPortfolioPage() {
  await requirePagePermission("content.manage");
  return (
    <PageBody>
      <PageHeader eyebrow="Portfolio" title="New project" />
      <div className="mt-6 max-w-3xl">
        <PortfolioForm action={savePortfolio.bind(null, null)} />
      </div>
    </PageBody>
  );
}
