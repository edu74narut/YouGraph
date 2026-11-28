import { z } from 'zod';

export const livenessSchema = z.strictObject({
  service: z.literal('yougraph-api'),
  status: z.literal('ok'),
});

export const readinessSchema = z.discriminatedUnion('database', [
  livenessSchema.extend({ database: z.literal('available') }),
  livenessSchema.extend({
    status: z.literal('unavailable'),
    database: z.literal('unavailable'),
  }),
]);

export type Readiness = z.infer<typeof readinessSchema>;

export const apiErrorSchema = z.strictObject({
  error: z.enum(['not_found', 'internal_error']),
});

export const directorySchema = z.object({
  departments: z.array(z.object({ id: z.string(), name: z.string() })),
  people: z.array(
    z.object({
      id: z.string(),
      departmentId: z.string(),
      name: z.string(),
      role: z.string(),
      bio: z.string(),
      skills: z.array(z.string()),
      softSkill: z.string(),
      certificate: z.string(),
      trajectory: z.array(z.string()),
      goal: z.string(),
      goalShared: z.boolean().optional(),
      careerSkills: z.array(z.string()).optional(),
      mentor: z.boolean(),
      isShared: z.boolean().optional(),
      mentorSkills: z.array(z.string()).optional(),
    }),
  ),
  projects: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      description: z.string(),
      period: z.string(),
      status: z.string(),
      technologies: z.array(z.string()),
      departmentId: z.string().nullable().optional(),
    }),
  ),
  memberships: z.array(
    z.object({ personId: z.string(), projectId: z.string(), contribution: z.string() }),
  ),
});
export type Directory = z.infer<typeof directorySchema>;
export type Person = Directory['people'][number];
export const personaSchema = z.enum(['colaborador', 'lideranca', 'rh']);
export type Persona = z.infer<typeof personaSchema>;

export const identities = {
  colaborador: {
    personId: 'tech-0',
    name: 'Mariana Alves',
    title: 'Colaborador',
    area: 'Tecnologia',
  },
  lideranca: { personId: 'prod-2', name: 'Lucas Lima', title: 'Liderança', area: 'Produto' },
  rh: { personId: 'rh-0', name: 'Mariana Lima', title: 'Recursos Humanos', area: 'RH' },
} as const satisfies Record<
  Persona,
  { personId: string; name: string; title: string; area: string }
>;

export * from './assistant.js';
export * from './career.js';
