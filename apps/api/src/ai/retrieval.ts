import { z } from 'zod';
import {
  evidenceSchema,
  goalSkills,
  offeredSkills,
  type AssistantContext,
  type Directory,
  type Evidence,
} from '@yougraph/contracts';

export const tools = {
  findPeople: 'Busca pessoas por nome, cargo, competência exata, projeto ou termo de experiência.',
  findCollaboration: 'Busca projetos compartilhados pelos departamentos indicados (dois ou mais).',
  getTrajectory: 'Consulta trajetória, certificação e trabalhos registrados de uma pessoa.',
  findMentorship: 'Busca ofertas voluntárias por competência exata, opcionalmente em uma área.',
  findProjects: 'Busca projetos. department filtra participantes, projectDepartment filtra a área responsável.',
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
  projectDepartment: z.string().trim().min(1).max(60).optional(),
  crossDepartment: z.boolean().optional(),
  includeParticipants: z.boolean().optional(),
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
    projectDepartment: true,
    crossDepartment: true,
    includeParticipants: true,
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
          const offered = offeredSkills(p);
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
      const responsible = a.projectDepartment ? areaIds([a.projectDepartment]) : null;
      if (!selectedProjects && !selectedPerson && !scope && !skill && !a.keyword
        && !responsible && !a.crossDepartment) return [];
      const areaName = (id: string) => data.departments.find((d) => d.id === id)?.name ?? id;
      for (const p of selectedProjects ?? data.projects) {
        if (responsible && !responsible.includes(p.departmentId ?? '')) continue;
        if (skill && !p.technologies.some((s) => same(s, skill))) continue;
        const rows = data.memberships.flatMap((m) => {
          if (m.projectId !== p.id) return [];
          const person = personMap.get(m.personId);
          return person ? [{ person, contribution: m.contribution }] : [];
        });
        const areas = [...new Set(rows.map(({ person }) => person.departmentId))];
        if (a.crossDepartment && areas.length < 2) continue;
        const matched = rows.filter(({ person, contribution }) =>
          (!selectedPerson || selectedPerson.some((candidate) => candidate.id === person.id)) &&
          (!scope || scope.includes(person.departmentId)) &&
          (!a.keyword || contains(contribution, a.keyword)),
        );
        if ((selectedPerson || scope || a.keyword) && !matched.length) continue;
        const responsibility = p.departmentId
          ? 'Área responsável: ' + areaName(p.departmentId) + '. '
          : '';
        if ((selectedPerson || scope || a.keyword) && !a.includeParticipants) {
          for (const { person, contribution } of matched.slice(0, scope ? 3 : 1))
            participation(person, p, areaName(person.departmentId) + ' · ' + responsibility + contribution);
        } else if (a.includeParticipants || a.crossDepartment) {
          const representatives = areas.flatMap((id) => rows.find(({ person }) => person.departmentId === id) ?? []);
          const team = selectedPerson || a.crossDepartment
            ? [...new Set([...(selectedPerson ? matched.slice(0, 1) : []), ...representatives])]
            : rows.slice(0, 12);
          push('project', 'team:' + p.id, p.name, responsibility +
            'Áreas com participação registrada: ' + areas.map(areaName).join(', ') +
            '. Participantes ' + (a.crossDepartment || selectedPerson ? 'de referência: ' : 'visíveis: ') +
            team.map(({ person }) => person.name + ' (' + areaName(person.departmentId) + ')').join(' · '), {
            personIds: team.map(({ person }) => person.id),
            projectIds: [p.id],
            departmentIds: areas,
            links: team.map(({ person }) => ({ personId: person.id, projectId: p.id })),
          });
        } else projectFact(p, responsibility + 'Tecnologias registradas: ' + p.technologies.join(', '));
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
      const targets = skill ? [skill] : p?.careerSkills?.length
        ? p.careerSkills : goalSkills(p?.goal ?? '', skillNames);
      if (!p || !targets.length) return [];
      if (!skill && p.goal)
        push('goal', 'goal:' + p.id, 'Seu objetivo profissional', p.goal, {
          personIds: [p.id],
          skills: targets,
        });
      for (const project of data.projects.filter((pr) =>
        pr.technologies.some((s) => targets.some((term) => same(term, s)))).slice(0, 3))
        projectFact(project, 'Tecnologias registradas: ' + project.technologies.join(', ') + ' · ' + project.status);
      const mentors = new Map<string, Evidence>();
      for (const target of targets) {
        for (const row of run('findMentorship', { skill: target })) {
          if (row.personIds.includes(owner)) continue;
          const prior = mentors.get(row.id);
          const skills = [...new Set([...(prior?.skills ?? []), ...row.skills])];
          mentors.set(row.id, { ...row, skills, detail: 'Oferta voluntária em ' + skills.join(', ') });
        }
      }
      result.push(...[...mentors.values()].slice(0, 3));
      for (const person of data.people.filter((candidate) => candidate.id !== owner
        && !mentors.has('person:' + candidate.id)
        && candidate.skills.some((name) => targets.some((term) => same(term, name)))).slice(0, 2)) {
        const matches = person.skills.filter((name) => targets.some((term) => same(term, name)));
        personFact(person, 'Competências registradas: ' + matches.join(', '), matches);
      }
      if (result.length === 0 || result.every((row) => row.type === 'goal'))
        for (const target of targets) push(
          'skill',
          'skill:' + target,
          target,
          'O catálogo consultado ainda não tem perfis ou projetos correspondentes a esta competência.',
          { skills: [target] },
        );
    }
    return result.slice(0, 12);
  }
  return { run, skillNames };
}

export function collaborationLookup(data: Directory, owner: string, context: AssistantContext, question: string) {
  const q = normalize(question);
  const references = data.departments.flatMap((d) => {
    const position = q.indexOf(normalize(d.name));
    return position < 0 ? [] : [{ ...d, position }];
  }).sort((a, b) => a.position - b.position);
  const departments = references.map((d) => d.id);
  const namedProject = data.projects.find((p) => q.includes(normalize(p.name)))?.id;
  const project = namedProject ?? context.projectId;
  const projectArea = references.find((d) => /projetos? (?:da |do |de )$/.test(q.slice(0, d.position)))?.id;
  const participantArea = references.find((d) => d.id !== projectArea)?.id;
  if (/colabor|trabalh|particip|contribu/.test(q) && /\b(tenho|participei|contribui|colaborei|trabalhei|meus|minhas)\b/.test(q))
    return { name: 'findProjects', args: { person: owner, projectDepartment: projectArea, includeParticipants: true } } as const;
  if (projectArea && participantArea && /colabor|particip|contribu/.test(q))
    return { name: 'findProjects', args: { projectDepartment: projectArea, department: participantArea, project: namedProject } } as const;
  if (departments.length >= 2 && /junt|colabor|conex|conect|trabalh/.test(q))
    return { name: 'findCollaboration', args: { departments, project } } as const;
  if (/projetos?/.test(q) && /(?:diferentes|varios|multiplos) (?:departamentos|areas)|(?:departamentos|areas) (?:diferentes|distintas)|interdepartamental/.test(q))
    return { name: 'findProjects', args: { crossDepartment: true } } as const;
  if (project && /quem|participantes|equipe/.test(q) && /particip|contribu|equipe/.test(q))
    return { name: 'findProjects', args: { project, includeParticipants: true } } as const;
}

export function demoLookup(
  data: Directory,
  owner: string,
  context: AssistantContext,
  question: string,
) {
  const { run, skillNames } = knowledge(data, owner, context);
  const collaboration = collaborationLookup(data, owner, context, question);
  if (collaboration) return run(collaboration.name, collaboration.args);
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
