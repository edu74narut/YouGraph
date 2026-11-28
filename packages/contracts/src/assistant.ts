import { z } from 'zod';

const id = z.string().min(1).max(160);
export const assistantContext = z.strictObject({
  departmentId: id.optional(),
  personId: id.optional(),
  projectId: id.optional(),
  filter: z.enum(['Pessoas', 'Projetos', 'Competências']).optional(),
});
export const assistantRequest = z.strictObject({
  question: z.string().trim().min(1).max(1000),
  context: assistantContext,
  previousTurn: z.uuid().optional(),
  mode: z.enum(['auto', 'demo']).default('auto'),
});
export const evidenceSchema = z.strictObject({
  id,
  type: z.enum(['person', 'project', 'department', 'skill', 'participation', 'goal']),
  label: z.string().max(240),
  detail: z.string().max(720),
  personIds: z.array(id).max(12),
  projectIds: z.array(id).max(12),
  skills: z.array(id).max(12),
  departmentIds: z.array(id).max(8),
  links: z.array(z.object({ personId: id, projectId: id })).max(12),
});
const highlights = z.object({
  people: z.array(id).max(40),
  projects: z.array(id).max(40),
  skills: z.array(id).max(40),
  departments: z.array(id).max(8),
  links: z.array(z.object({ personId: id, projectId: id })).max(80),
});
export const assistantResponse = z.strictObject({
  version: z.literal(1),
  mode: z.enum(['demo', 'llm']),
  turn: z.uuid(),
  status: z.enum(['answered', 'insufficient_evidence', 'restricted']),
  answer: z.string().max(1800),
  evidence: z.array(evidenceSchema).max(12),
  highlights,
  graphActions: z.array(z.enum(['explore', 'restore'])).max(2),
  suggestedQuestions: z.array(z.string().max(160)).max(3),
});
export type AssistantResponse = z.infer<typeof assistantResponse>;
export type AssistantContext = z.infer<typeof assistantContext>;
export type Evidence = z.infer<typeof evidenceSchema>;
