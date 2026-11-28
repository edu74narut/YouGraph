import { randomUUID } from 'node:crypto';
import { careerPlan, goalSkills, skillKey, type CareerPlan, type CareerUpdate } from '@yougraph/contracts';

type Revision = NonNullable<CareerPlan['current']>;
type Objective = Pick<Revision, 'title' | 'description' | 'skills'>;
type Storage = { goal: string; developmentProgress: number; careerPlan?: unknown; goalShared?: boolean };

function revision(objective: Objective, id: string, related = objective.skills): Revision {
  const [first, second] = related;
  const focus = first ? ' em ' + first : '';
  return {
    ...objective, id, completed: [],
    steps: [
      { id: 'explore', title: 'Mapear conhecimentos' + focus,
        description: first ? 'Reúna referências e escolha o que praticar para avançar no objetivo.'
          : 'Localize referências para “' + objective.title + '” e escolha o que praticar.' },
      { id: 'practice', title: 'Aplicar o aprendizado' + (second ? ' em ' + second : focus),
        description: 'Experimente uma atividade ou projeto ligado ao objetivo e registre o que funcionou.' },
      { id: 'review', title: 'Revisar os aprendizados',
        description: 'Compare a prática com o objetivo e defina o próximo passo com base no que aprendeu.' },
    ],
  };
}

export function readCareer(record: Storage, catalog: string[] = []): CareerPlan {
  if (record.careerPlan) return careerPlan.parse(record.careerPlan);
  const title = record.goal;
  const current = title.trim() ? revision({ title, description: '', skills: goalSkills(title, catalog) }, 'legacy') : null;
  if (current) current.completed = current.steps.slice(0, record.developmentProgress).map((step) => step.id);
  return { current, history: [] };
}

export class CareerConflict extends Error {}
export class CareerInputError extends Error {
  constructor(readonly code: 'unknown_skill' | 'sharing_unavailable' | 'unknown_step') {
    super(code);
  }
}

export function editCareer(record: Storage, update: CareerUpdate, catalog: string[], canShare: boolean) {
  const plan = readCareer(record, catalog);
  const current = plan.current;
  if (update.revisionId !== (current?.id ?? null)) throw new CareerConflict();
  let goalShared = record.goalShared === true;
  if (update.action === 'goal') {
    const names = new Map(catalog.map((name) => [skillKey(name), name]));
    const picked = update.skills.map((name) => names.get(skillKey(name)));
    if (picked.some((name) => !name)) throw new CareerInputError('unknown_skill');
    const skills = [...new Set(picked as string[])];
    const objective = { title: update.title, description: update.description, skills };
    if (!current || current.title !== objective.title || current.description !== objective.description
      || skills.length !== current.skills.length || skills.some((name) => !current.skills.includes(name))) {
      const focus = skills.length ? skills : goalSkills(objective.title + " " + objective.description, catalog);
      const next = revision(objective, randomUUID(), focus);
      if (current) plan.history.unshift(current);
      plan.current = next;
      // A previous publication applies only to that specific revision.
      goalShared = false;
    }
  } else if (update.action === 'visibility') {
    if (update.shared && !canShare) throw new CareerInputError('sharing_unavailable');
    goalShared = update.shared;
  } else {
    if (!current?.steps.some((step) => step.id === update.stepId)) throw new CareerInputError('unknown_step');
    const completed = current.completed.filter((id) => id !== update.stepId);
    current.completed = update.completed ? [...completed, update.stepId] : completed;
  }
  return {
    careerPlan: plan,
    goal: plan.current?.title ?? '',
    goalShared,
    developmentProgress: plan.current?.completed.length ?? 0,
  };
}

export function editLegacyCareer(record: Storage, goal: string | undefined, progress: number | undefined, catalog: string[]) {
  const plan = readCareer(record, catalog);
  let goalShared = record.goalShared === true;
  if (goal !== undefined && goal !== record.goal) {
    if (plan.current) plan.history.unshift(plan.current);
    plan.current = goal ? revision({ title: goal, description: '', skills: goalSkills(goal, catalog) }, randomUUID()) : null;
    goalShared = false;
  }
  if (plan.current && progress !== undefined)
    plan.current.completed = plan.current.steps.slice(0, progress).map((step) => step.id);
  return {
    careerPlan: plan,
    goal: goal ?? record.goal,
    goalShared,
    developmentProgress: plan.current?.completed.length ?? progress ?? record.developmentProgress,
  };
}
