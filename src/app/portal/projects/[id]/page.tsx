import { notFound } from "next/navigation";
import { PageBody } from "@/components/portal/page";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { loadProjectAccess } from "@/lib/projects/load";
import { projectTabs, ProjectHeader } from "../ui";
import { ClientProjectView } from "./client-view";
import { TeamProjectView } from "./team-view";

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const loaded = await loadProjectAccess(me, id);
  if (!loaded) notFound();
  const { access } = loaded;
  const { created } = await searchParams;
  const header = await db.project.findUniqueOrThrow({
    where: { id },
    select: { id: true, publicId: true, name: true, status: true, organization: { select: { companyName: true } } },
  });
  return (
    <PageBody>
      <ProjectHeader project={header} tabs={projectTabs(id, access)} current={`/portal/projects/${id}`} />
      {created === "1" && (
        <p role="status" className="mt-5 rounded-lg border border-[#16653a]/25 bg-[#e3f5ea] px-3.5 py-2.5 text-sm text-[#16653a]">
          Project created as {header.publicId}. Add the team under Settings &amp; team, then milestones and tasks.
        </p>
      )}
      {access.asClient ? <ClientProjectView projectId={id} meId={me.id} /> : <TeamProjectView projectId={id} access={access} me={me} />}
    </PageBody>
  );
}
