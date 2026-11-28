import { describe, expect, it } from 'vitest';
import { directorySchema, identities } from '@yougraph/contracts';
import { makeDirectory } from '../../api/prisma/directory';
import { graph } from '../src/atlas';
import { retrieve } from '../src/retrieve';

const directory = makeDirectory();
const people = new Map(directory.people.map((p) => [p.id, p]));
const projects = new Map(directory.projects.map((p) => [p.id, p]));

describe('base sintética e evidências', () => {
  it('gera dados determinísticos e identidades correspondentes aos perfis', () => {
    expect(makeDirectory()).toEqual(directory);
    expect(directorySchema.safeParse(directory).success).toBe(true);
    expect(directory.departments).toHaveLength(5);
    expect(people.size).toBe(150);
    expect(projects.size).toBe(40);
    expect(new Set(directory.people.flatMap((person) => person.skills)).size).toBe(110);
    for (const identity of Object.values(identities))
      expect(people.get(identity.personId)?.name).toBe(identity.name);
  });
  it('mantém participantes únicos, referências válidas e equipes interdisciplinares', () => {
    const memberships = directory.memberships;
    expect(memberships).toHaveLength(400);
    expect(new Set(memberships.map((m) => m.personId)).size).toBe(150);
    expect(new Set(memberships.map((m) => m.personId + '/' + m.projectId)).size).toBe(
      memberships.length,
    );
    for (const member of memberships) {
      expect(people.has(member.personId) && projects.has(member.projectId)).toBe(true);
    }
    for (const project of directory.projects) {
      const team = memberships.filter((m) => m.projectId === project.id);
      expect(new Set(team.map((m) => people.get(m.personId)?.departmentId)).size).toBeGreaterThan(
        1,
      );
    }
  });
  it('cria arestas de pessoas que realmente participaram de projetos em comum', () => {
    for (const department of directory.departments) {
      const projection = graph(directory, department.id, 'Pessoas');
      expect(projection.nodes).toHaveLength(30);
      expect(projection.links.length).toBeGreaterThan(20);
      for (const { a, b } of projection.links) {
        const aProjects = new Set(
          directory.memberships.filter((m) => m.personId === a.id).map((m) => m.projectId),
        );
        expect(
          directory.memberships.some((m) => m.personId === b.id && aProjects.has(m.projectId)),
        ).toBe(true);
      }
    }
  });
  it('mantém um perfil recém-criado sem relações dentro da constelação do departamento', () => {
    const data = structuredClone(directory);
    data.people.push({
      id: 'user-new', name: 'Joana Exemplo', departmentId: 'tech', role: 'Engenheira',
      bio: '', skills: [], softSkill: '', certificate: '', trajectory: [], goal: '', mentor: false,
      isShared: false, developmentProgress: 0, mentorSkills: [],
    });
    const projection = graph(data, 'tech', 'Pessoas');
    const newcomer = projection.nodes.find((node) => node.id === 'user-new')!;
    const radii = projection.nodes.filter((node) => node.id !== newcomer.id).map((node) => Math.hypot(node.x, node.y)).sort((a, b) => a - b);
    expect(projection.links.some(({ a, b }) => a.id === newcomer.id || b.id === newcomer.id)).toBe(false);
    expect(Math.hypot(newcomer.x, newcomer.y)).toBeLessThan(radii[Math.floor(radii.length * 0.9)]!);
  });
  it('projeta vínculos entre pessoas, competências e projetos com coordenadas finitas', () => {
    for (const kind of ['Projetos', 'Competências'] as const) {
      const { nodes, links } = graph(directory, 'tech', kind);
      expect(nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y))).toBe(true);
      for (const { a, b } of links) {
        if (kind === 'Projetos')
          expect(
            directory.memberships.some((m) => m.personId === a.id && m.projectId === b.id),
          ).toBe(true);
        else expect(people.get(a.id)?.skills).toContain(b.id);
      }
    }
  });
  it('fundamenta React + checkout com as duas evidências, e PostgreSQL com a tecnologia do projeto', () => {
    const matches = retrieve(directory, 'Quem tem React e participou do checkout?');
    expect(matches.map((row) => row.id)).toContain('tech-0');
    for (const row of matches) {
      expect(people.get(row.id)?.skills).toContain('React');
      expect(
        row.related.some(
          (id) =>
            projects.get(id)?.name.startsWith('Checkout') &&
            directory.memberships.some((m) => m.personId === row.id && m.projectId === id),
        ),
      ).toBe(true);
    }
    const results = retrieve(directory, 'Quais projetos utilizam PostgreSQL?');
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((r) => projects.get(r.id)?.technologies.includes('PostgreSQL'))).toBe(
      true,
    );
    expect(retrieve(directory, 'Quais projetos usam hologramas?')).toEqual([]);
  });
});
