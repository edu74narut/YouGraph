import { z } from 'zod';

export const careerSkills = z.array(z.string().trim().min(1).max(60)).max(8);
export const careerQuestion = 'Quais conhecimentos, mentores e projetos podem ajudar no meu objetivo profissional?';

const objective = {
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(800),
  skills: careerSkills,
};
const revision = z.object({
  ...objective,
  id: z.string(),
  steps: z.array(z.object({ id: z.string(), title: z.string(), description: z.string() })),
  completed: z.array(z.string()),
});
export const careerPlan = z.object({ current: revision.nullable(), history: z.array(revision) });
export const careerResponse = careerPlan.extend({ shared: z.boolean() });
export const careerUpdate = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('goal'), ...objective, revisionId: z.string().nullable() }),
  z.strictObject({ action: z.literal('progress'), revisionId: z.string(), stepId: z.string(), completed: z.boolean() }),
  z.strictObject({ action: z.literal('visibility'), revisionId: z.string(), shared: z.boolean() }),
]);
export type CareerPlan = z.infer<typeof careerPlan>;
export type CareerResponse = z.infer<typeof careerResponse>;
export type CareerUpdate = z.infer<typeof careerUpdate>;

export const skillKey = (term: string) => term.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function skillCatalog(data: { people: { skills: string[] }[]; projects: { technologies: string[] }[] }) {
  const names = [...data.people.flatMap((p) => p.skills), ...data.projects.flatMap((p) => p.technologies)];
  const catalog = new Map(names.map((name) => [skillKey(name), name]));
  return [...catalog.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function goalSkills(text: string, catalog: string[]) {
  const terms = skillKey(text);
  const matches = catalog.filter((name) => {
    const escaped = skillKey(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(?<![\\p{L}\\p{N}+#])' + escaped + '(?![\\p{L}\\p{N}+#])', 'u').test(terms);
  });
  return matches.sort((a, b) => b.length - a.length).slice(0, 8);
}

export function offeredSkills(person: { mentor: boolean; mentorSkills?: string[]; skills: string[] }) {
  return person.mentor ? person.mentorSkills?.length ? person.mentorSkills : person.skills.slice(0, 1) : [];
}
