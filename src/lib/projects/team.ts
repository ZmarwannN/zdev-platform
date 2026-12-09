import "server-only";
import { db } from "@/lib/db";

/** People who can be assigned work on a project: its lead and members, minus deactivated accounts. */
export async function projectTeam(projectId: string) {
  const p = await db.project.findUniqueOrThrow({
    where: { id: projectId },
    select: {
      manager: { select: { id: true, name: true, status: true } },
      members: { select: { user: { select: { id: true, name: true, status: true } } } },
      milestones: { select: { id: true, title: true }, orderBy: [{ order: "asc" }, { dueDate: "asc" }] },
    },
  });
  const people = [p.manager, ...p.members.map((m) => m.user)].filter((u): u is NonNullable<typeof u> => !!u && u.status !== "DEACTIVATED");
  const team = [...new Map(people.map((u) => [u.id, { id: u.id, name: u.name }])).values()];
  return { team, milestones: p.milestones };
}
