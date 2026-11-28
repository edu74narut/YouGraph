import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { directorySchema } from '@yougraph/contracts';
import { connectDatabase } from '../src/db.js';
import { loadDirectory } from '../src/directory.js';
import { knowledge } from '../src/ai/retrieval.js';

it.skipIf(!process.env.AI_TEST_DATABASE_URL)(
  'recupera nova participação persistida em PostgreSQL',
  async () => {
    const db = connectDatabase(process.env.AI_TEST_DATABASE_URL!);
    const projectId = 'f03-test-' + randomUUID();
    try {
      const person = await db.person.findUniqueOrThrow({ where: { id: 'tech-0' } });
      await db.project.create({
        data: {
          id: projectId,
          name: 'Projeto de integração F03',
          description: 'Registro transitório do teste',
          period: '2026',
          status: 'Em andamento',
          technologies: ['React'],
          memberships: { create: { personId: person.id, contribution: projectId } },
        },
      });
      const snapshot = directorySchema.parse(await loadDirectory(db));
      const evidence = knowledge(snapshot, person.id, {}).run('findProjects', {
        keyword: projectId,
      });
      expect(evidence[0]?.links).toEqual([{ projectId, personId: person.id }]);
    } finally {
      try {
        await db.$transaction([
          db.membership.deleteMany({ where: { projectId } }),
          db.project.deleteMany({ where: { id: projectId } }),
        ]);
      } finally {
        await db.$disconnect();
      }
    }
  },
);
