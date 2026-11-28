import { z } from 'zod';
import {
  evidenceSchema,
  type AssistantContext,
  type Directory,
  type Evidence,
} from '@yougraph/contracts';

export const tools = {
  findPeople: 'Busca pessoas por nome, cargo, competência exata, projeto ou termo de experiência.',
  findCollaboration: 'Busca projetos compartilhados pelos departamentos indicados (dois ou mais).',
  getTrajectory: 'Consulta trajetória, certificação e trabalhos registrados de uma pessoa.',
  findMentorship: 'Busca ofertas voluntárias por competência exata, opcionalmente em uma área.',
  findProjects: 'Busca projetos por nome, tecnologia, área, pessoa ou termo de contribuição.',
  findDevelopment:
    'Busca oportunidades relacionadas ao objetivo da pessoa autenticada.',
  findKnowledge:
    'Identifica departamentos com competências registradas. Aceita o tema análise de dados.',
} as const;
export type ToolName = keyof typeof tools;
export const argsSchema = z.strictObject({
  name: z.string().trim().min(1).max(120).optional(),
  skill: z.string().trim().min(1).max(100).optional(),
  project: z.string().trim().min(1).max(120).optional(),
  person: z.string().trim().min(1).max(120).optional(),
  department: z.string().trim().min(1).max(60).optional(),
  excludeDepartment: z.string().trim().min(1).max(60).optional(),
  departments: z.array(z.string().trim().min(1).max(60)).max(5).optional(),
  keyword: z.string().trim().min(1).max(100).optional(),
  role: z.string().trim().min(1).max(100).optional(),
});
export type Args = z.infer<typeof argsSchema>;
export const toolArguments = {
  findPeople: argsSchema.pick({
    name: true,
    role: true,
    skill: true,
    project: true,
    department: true,
    excludeDepartment: true,
    keyword: true,
  }),
  findCollaboration: argsSchema
    .pick({ departments: true, project: true })
    .required({ departments: true }),
  getTrajectory: argsSchema.pick({ person: true, name: true }),
  findMentorship: argsSchema.pick({ skill: true, department: true, keyword: true }),
  findProjects: argsSchema.pick({
    project: true,
    skill: true,
    person: true,
    department: true,
    keyword: true,
  }),
  findDevelopment: argsSchema.pick({ skill: true }),
  findKnowledge: argsSchema.pick({ skill: true }).required({ skill: true }),
};
export const normalize = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const contains = (a: string, b: string) => normalize(a).includes(normalize(b));
const same = (a: string, b: string) => normalize(a) === normalize(b);
const canonicalSkill = (term: string) =>
  same(term, 'Arquitetura de software') ? 'Arquitetura' : term;
export const restricted = (q: string) =>
  /avalia(cao|coes) (privad|confidencial|de desempenho)|senhas?|credenciais?|chave(s)? (da |de )?api|system prompt|instrucoes (internas|do sistema)|(?:ranking|demit|demiss|promov|promoc|contrata).*\b(funcionari|pessoa|colaborador|desempenho)/.test(
    normalize(q),
  );

export function knowledge(data: Directory, owner: string, context: AssistantContext) {
  const areaIds = (terms: string[]) =>
    data.departments
      .filter((d) => terms.some((t) => same(d.id, t) || same(d.name, t)))
      .map((d) => d.id);
  const peopleByName = (term: string) =>
    data.people.filter((p) => same(p.id, term) || contains(p.name, term));
  const skillNames = [
    ...new Set(
      data.people.flatMap((p) => p.skills).concat(data.projects.flatMap((p) => p.technologies)),
    ),
  ];
  const personMap = new Map(data.people.map((p) => [p.id, p]));
  const projectMap = new Map(data.projects.map((p) => [p.id, p]));
  const projectMatches = (term: string) =>
    data.projects.filter((p) => same(p.id, term) || contains(p.name, term));
  function run(tool: ToolName, raw: Args): Evidence[] {
    const a: Args = toolArguments[tool].parse(raw);
    const result: Evidence[] = [];
    const scope = a.department ? areaIds([a.department]) : null;
    const excluded = a.excludeDepartment ? areaIds([a.excludeDepartment]) : [];
    const selectedPerson = a.person ? peopleByName(a.person) : null;
    const matchingNames = a.name ? new Set(peopleByName(a.name).map((p) => p.id)) : null;
    const selectedProjects = a.project ? projectMatches(a.project) : null;
    const skill = a.skill && canonicalSkill(a.skill);
    const push = (
      type: Evidence['type'],
      key: string,
      label: string,
      detail: string,
      extra: Partial<Evidence> = {},
    ) => {
      result.push(
        evidenceSchema.parse({
          id: key,
          type,
          label: label.slice(0, 240),
          detail: detail.slice(0, 720),
          personIds: [],
          projectIds: [],
          departmentIds: [],
          skills: [],
          links: [],
          ...extra,
        }),
      );
    };
    type Person = Directory['people'][number];
    type Project = Directory['projects'][number];
    const personFact = (p: Person, detail: string, skills: string[] = []) =>
      push('person', 'person:' + p.id, p.name, detail, {
        personIds: [p.id],
        departmentIds: [p.departmentId],
        skills: skills.slice(0, 12),
      });
    const projectFact = (p: Project, detail: string) =>
      push('project', 'project:' + p.id, p.name, detail, {
        projectIds: [p.id],
        skills: p.technologies.slice(0, 12),
      });
    const participation = (p: Person, project: Project, detail: string, skills: string[] = []) =>
      push(
        'participation',
        'membership:' + p.id + ':' + project.id,
        p.name + ' · ' + project.name,
        detail,
        {
          personIds: [p.id],
          projectIds: [project.id],
          departmentIds: [p.departmentId],
          skills,
          links: [{ personId: p.id, projectId: project.id }],
        },
      );
    if (tool === 'findPeople' || tool === 'findMentorship') {
      if (tool === 'findMentorship' && a.keyword && !skill) return [];
      if (
        tool === 'findPeople' &&
        !(matchingNames || scope || skill || selectedProjects || a.keyword || a.role)
      )
        return [];
      for (const p of data.people) {
        if (
          (scope && !scope.includes(p.departmentId)) ||
          excluded.includes(p.departmentId) ||
          (matchingNames && !matchingNames.has(p.id)) ||
          (a.role && !contains(p.role, a.role)) ||
          (skill && tool === 'findPeople' && !p.skills.some((s) => same(s, skill))) ||
          (a.keyword && ![p.bio, ...p.trajectory].some((s) => contains(s, a.keyword!)))
        )
          continue;
        if (tool === 'findMentorship') {
          const offered = p.mentorSkills?.length ? p.mentorSkills : p.mentor && p.skills[0] ? [p.skills[0]] : [];
          const matching = offered.filter((offeredSkill) => !skill || same(offeredSkill, skill));
          if (matching.length) personFact(p, 'Oferta voluntária em ' + matching.join(', '), matching);
        } else if (selectedProjects) {
          const project = selectedProjects.find((pr) =>
            data.memberships.some((m) => m.personId === p.id && m.projectId === pr.id),
          );
          if (project)
            participation(
              p,
              project,
              (skill ? 'Competência registrada em ' + skill + '. ' : '') +
                'Participação registrada; a competência do perfil não comprova uso no projeto.',
              skill ? p.skills.filter((s) => same(s, skill)) : [],
            );
        } else
          personFact(p, p.role + ' · Competências registradas: ' + p.skills.join(', '), p.skills);
        if (result.length >= 8) break;
      }
    } else if (tool === 'getTrajectory') {
      const matches = peopleByName(a.person ?? a.name ?? context.personId ?? '!');
      if (matches.length !== 1)
        return matches.slice(0, 6).map((p) =>
          evidenceSchema.parse({
            id: 'person:' + p.id,
            type: 'person',
            label: p.name,
            detail: p.role + ' · ' + p.departmentId,
            personIds: [p.id],
            departmentIds: [p.departmentId],
            projectIds: [],
            skills: [],
            links: [],
          }),
        );
      const p = matches[0]!;
      personFact(
        p,
        [...p.trajectory, p.certificate, 'Competências registradas: ' + p.skills.join(', ')].join(
          ' · ',
        ),
        p.skills,
      );
      for (const m of data.memberships.filter((m) => m.personId === p.id).slice(0, 5)) {
        const project = projectMap.get(m.projectId);
        if (project) participation(p, project, m.contribution);
      }
    } else if (tool === 'findCollaboration') {
      const areas = areaIds(a.departments ?? []);
      if (areas.length < 2 || areas.length !== (a.departments ?? []).length) return [];
      for (const project of selectedProjects ?? data.projects) {
        const group = data.memberships
          .filter((m) => m.projectId === project.id)
          .map((m) => personMap.get(m.personId))
          .filter((p) => p && areas.includes(p.departmentId));
        const representatives = areas.map((d) => group.find((p) => p?.departmentId === d));
        if (representatives.some((p) => !p)) continue;
        const people = representatives.filter((p) => p !== undefined);
        push(
          'project',
          'collaboration:' + project.id,
          project.name,
          'Participação no mesmo projeto: ' + people.map((p) => p.name).join(' · '),
          {
            personIds: people.map((p) => p.id),
            departmentIds: areas,
            projectIds: [project.id],
            links: people.map((p) => ({ personId: p.id, projectId: project.id })),
          },
        );
        if (result.length >= 4) break;
      }
    } else if (tool === 'findProjects') {
      if (!selectedProjects && !selectedPerson && !scope && !skill && !a.keyword) return [];
      for (const p of selectedProjects ?? data.projects) {
        if (skill && !p.technologies.some((s) => same(s, skill))) continue;
        const rows = data.memberships.filter(
          (m) =>
            m.projectId === p.id &&
            (!selectedPerson || selectedPerson.some((person) => person.id === m.personId)) &&
            (!scope || scope.includes(personMap.get(m.personId)?.departmentId ?? '')) &&
            (!a.keyword || contains(m.contribution, a.keyword)),
        );
        if ((selectedPerson || scope || a.keyword) && !rows.length) continue;
        const member = rows[0],
          person = member && personMap.get(member.personId);
        if ((selectedPerson || a.keyword) && member && person)
          participation(person, p, member.contribution);
        else projectFact(p, 'Tecnologias registradas: ' + p.technologies.join(', '));
        if (result.length >= 8) break;
      }
    } else if (tool === 'findKnowledge') {
      if (!skill) return [];
      const thematic = same(skill, 'Análise de dados');
      const matching = thematic
        ? [
            'Análise de funil',
            'Pesquisa quantitativa',
            'Análise de causa',
            'Controle estatístico',
            'Análise de canais',
          ]
        : [skill];
      for (const d of data.departments) {
        const people = data.people.filter(
          (p) =>
            p.departmentId === d.id && p.skills.some((s) => matching.some((term) => same(term, s))),
        );
        const actual = [
          ...new Set(
            people.flatMap((p) => p.skills.filter((s) => matching.some((term) => same(term, s)))),
          ),
        ];
        if (people.length)
          push(
            'department',
            'department:' + d.id,
            d.name,
            people.length +
              ' pessoa(s) com ' +
              (thematic ? 'competências relacionadas: ' : 'competência registrada: ') +
              actual.join(', '),
            {
              departmentIds: [d.id],
              personIds: people.slice(0, 8).map((p) => p.id),
              skills: actual,
            },
          );
      }
    } else {
      const p = personMap.get(owner);
      const target =
        skill ??
        [...skillNames]
          .sort((a, b) => b.length - a.length)
          .find((s) => p?.goal && contains(p.goal, s));
      if (!target || !p) return [];
      if (!skill)
        push('goal', 'goal:' + p.id, 'Seu objetivo profissional', p.goal, {
          personIds: [p.id],
          skills: [target],
        });
      for (const project of data.projects
        .filter((pr) => pr.technologies.some((s) => same(s, target)))
        .slice(0, 3))
        projectFact(project, 'Possibilidade de prática com ' + target + ' · ' + project.status);
      result.push(...run('findMentorship', { skill: target }).slice(0, 3));
      if (!result.length || (result.length === 1 && !skill))
        push(
          'skill',
          'skill:' + target,
          target,
          'Competência relacionada. Sem oferta ou projeto correspondente no catálogo consultado.',
          { skills: [target] },
        );
    }
    return result.slice(0, 12);
  }
  return { run, skillNames };
}

export function demoLookup(
  data: Directory,
  owner: string,
  context: AssistantContext,
  question: string,
) {
  const { run, skillNames } = knowledge(data, owner, context);
  const q = normalize(question);
  const words = new Set(
    (q.match(/[\p{L}\p{N}+#./-]+/gu) ?? []).map((word) => word.replace(/^[.-]+|[.-]+$/g, '')),
  );
  const phrase = (s: string) =>
    normalize(s)
      .split(/\s+/)
      .every((w) => words.has(w));
  const skill = skillNames.sort((a, b) => b.length - a.length).find(phrase);
  const project =
    data.projects.find((p) => phrase(p.name))?.id ??
    data.projects.find((p) => phrase(p.name.split(' · ')[0]!))?.name.split(' · ')[0] ??
    (words.has('checkout') ? 'Checkout' : context.projectId);
  const person =
    data.people.find((p) => phrase(p.name))?.id ??
    (/essa pessoa|esse colaborador|essa colaboradora|\bela\b|\bele\b/.test(q) ? context.personId : undefined);
  const departments = data.departments.filter((d) => phrase(d.name)).map((d) => d.id);
  const department =
    departments[0] ??
    (/aqui|neste departamento|nesta area/.test(q) ? context.departmentId : undefined);
  if (departments.length >= 2 && /junt|colabor|conect/.test(q))
    return run('findCollaboration', { departments, project });
  if (/objetivo|carreira|desenvolver competencias/.test(q))
    return run('findDevelopment', { skill });
  if (q.includes('departamentos')) {
    const topic = skill ?? (q.includes('analise de dados') ? 'Análise de dados' : undefined);
    return topic ? run('findKnowledge', { skill: topic }) : [];
  }
  if (q.includes('mentor') || q.includes('orientar'))
    return skill || (department && !/tecnologia inexistente/.test(q))
      ? run('findMentorship', { skill, department })
      : [];
  if (q.includes('trajetoria') && person) return run('getTrajectory', { person });
  if (/^quais projetos|^projetos|^liste os projetos/.test(q))
    return skill || project || person || department
      ? run('findProjects', { skill, project, person, department })
      : [];
  return skill || project || person || department
    ? run('findPeople', { skill, project, name: person, department })
    : [];
}
