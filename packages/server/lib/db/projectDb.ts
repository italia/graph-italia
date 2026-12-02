import { prisma } from "./prisma";

/**
 * Creates a default project owned by the user and adds them as ADMIN member.
 * The project name is derived from the email prefix (e.g. "l.ponticelli's default project").
 * If the user already owns at least one project, skips creation and returns null.
 * Called automatically on user registration.
 */
export async function createDefaultProject(userId: string, email?: string) {
  const existing = await prisma.project.findFirst({
    where: { ownerId: userId },
    select: { id: true },
  });
  if (existing) return null;

  const prefix = email ? email.split("@")[0] : null;
  const name = prefix ? `${prefix}'s default project` : "Default Project";

  return prisma.$transaction(async (tx) => {
    const project = await tx.project.create({
      data: {
        name,
        ownerId: userId,
      },
    });
    await tx.projectMember.create({
      data: {
        userId,
        projectId: project.id,
        role: "ADMIN",
      },
    });
    return project;
  });
}

/**
 * Returns the id of the user's first (oldest) project — owned or member-of.
 * When a user has only one project this is transparent to the frontend.
 */
export async function getDefaultProjectId(userId: string): Promise<string | null> {
  const project = await prisma.project.findFirst({
    where: {
      OR: [
        { ownerId: userId },
        { members: { some: { userId } } },
      ],
    },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  return project?.id ?? null;
}

/**
 * Returns true if the user can modify (update/delete/publish) resources in a project.
 * Allowed if: project owner OR ProjectMember with role ADMIN.
 */
export async function canUserModifyProject(
  userId: string,
  projectId: string,
): Promise<boolean> {
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      OR: [
        { ownerId: userId },
        { members: { some: { userId } } }, // Simple check: any member can see/use it for now, can be refined to ADMIN role
        { orgs: { some: { org: { members: { some: { userId } } } } } },
      ],
    },
    select: { id: true },
  });
  return !!project;
}


/**
 * Returns true if the user can delete an item (chart, dashboard, data source)
 * of a project: its author (createdById) or the project owner. Members who
 * reach the project through an organization (or as direct members) can edit
 * its items but not delete what others created. Items with no known author
 * (created before authors were recorded, or through an API key) can be
 * deleted by the project owner only.
 */
export async function canUserDeleteItem(
  userId: string,
  projectId: string,
  createdById: string | null | undefined,
): Promise<boolean> {
  if (!(await canUserModifyProject(userId, projectId))) return false;
  if (createdById && createdById === userId) return true;
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { ownerId: true },
  });
  return project?.ownerId === userId;
}
