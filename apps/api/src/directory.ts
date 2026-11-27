import type { PrismaClient } from './generated/prisma/client.js';

export async function loadDirectory(db: PrismaClient) {
  const [departments, people, projects, memberships] = await db.$transaction([
    db.department.findMany({ orderBy: { id: 'asc' } }),
    db.person.findMany({ orderBy: { name: 'asc' } }),
    db.project.findMany({ orderBy: { name: 'asc' } }),
    db.membership.findMany(),
  ]);
  return { departments, people, projects, memberships };
}
