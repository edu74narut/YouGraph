import type { AssistantResponse, Directory } from '@yougraph/contracts';

export function projectEvidence(
  data: Directory,
  projects: string[],
  people?: string[],
): AssistantResponse['highlights'] {
  const visibleProjects = data.projects.filter((p) => projects.includes(p.id)).map((p) => p.id);
  const profiles = data.people.filter((person) => !people || people.includes(person.id));
  const links = data.memberships
    .filter((m) => visibleProjects.includes(m.projectId) && profiles.some((p) => p.id === m.personId))
    .map(({ personId, projectId }) => ({ personId, projectId }));
  const participants = profiles.filter((p) => links.some((m) => m.personId === p.id));
  return {
    people: participants.map((p) => p.id),
    projects: visibleProjects,
    departments: [...new Set(participants.map((p) => p.departmentId))],
    skills: [],
    links,
  };
}
