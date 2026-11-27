import type { Directory } from '@yougraph/contracts';
import { normalize } from './atlas';

interface Evidence {
  id: string;
  title: string;
  reason: string;
  href: string;
  related: string[];
}

export function retrieve(data: Directory, question: string): Evidence[] {
  const words = new Set(normalize(question).match(/[\p{L}\p{N}.+#/-]+/gu) ?? []);
  const matches = (term: string) =>
    normalize(term)
      .split(/\s+/)
      .every((word) => words.has(word));
  const query = normalize(question);
  const skills = [...new Set(data.people.flatMap((person) => person.skills))].filter(matches);
  const projects = data.projects.filter((project) => {
    const name = project.name.split(' · ')[0]!;
    return matches(name) || (words.has('checkout') && name.startsWith('Checkout'));
  });
  const asksForProjects = /^(quais projetos|projetos|liste os projetos)/.test(query);
  if (asksForProjects && skills.length) {
    return data.projects
      .filter((project) => skills.every((skill) => project.technologies.includes(skill)))
      .map((project) => ({
        id: project.id,
        title: project.name,
        reason: project.technologies.join(' · '),
        href: '#/projetos/' + project.id,
        related: skills,
      }));
  }
  const mentors = query.includes('mentor');
  const names = data.people.filter((person) => matches(person.name));
  const areas = data.departments.filter((area) => matches(area.name));
  const collaboration = areas.length >= 2 && query.includes('colabor');
  if (!skills.length && !projects.length && !mentors && !names.length && !collaboration) return [];
  const teamProjects = new Map<string, Set<string>>();
  for (const member of data.memberships) {
    const team = teamProjects.get(member.projectId) ?? new Set<string>();
    team.add(member.personId);
    teamProjects.set(member.projectId, team);
  }
  const matchingProjects = collaboration
    ? data.projects.filter((project) =>
        areas.every((area) =>
          data.people.some(
            (person) =>
              person.departmentId === area.id && teamProjects.get(project.id)?.has(person.id),
          ),
        ),
      )
    : projects;
  const results: Evidence[] = [];
  for (const person of data.people) {
    if (
      (mentors && (!person.mentor || (skills.length > 0 && !skills.includes(person.skills[0]!)))) ||
      (names.length && !names.includes(person)) ||
      !skills.every((skill) => person.skills.includes(skill))
    )
      continue;
    if (collaboration && !areas.some((area) => area.id === person.departmentId)) continue;
    const shared = matchingProjects.filter((project) =>
      teamProjects.get(project.id)?.has(person.id),
    );
    if ((collaboration || projects.length) && !shared.length) continue;
    const reasons = [...skills, ...shared.map((project) => project.name)];
    if (mentors) reasons.push('Oferece mentoria em ' + person.skills[0]);
    if (names.length && query.includes('trajetoria')) reasons.push(...person.trajectory);
    results.push({
      id: person.id,
      title: person.name,
      reason: reasons.join(' · ') || person.role,
      href: '#/perfil/' + person.id,
      related: [...shared.map((project) => project.id), ...skills],
    });
  }
  return results;
}
