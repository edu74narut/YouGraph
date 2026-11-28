import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { makeDirectory } from '../../api/prisma/directory';
import { DirectoryStatus } from '../src/DirectoryStatus';
import { Login } from '../src/App';
import { Profile, Projects, Skills } from '../src/Pages';
import { Space } from '../src/Space';
import { graph } from '../src/atlas';
import { projectEvidence } from '../src/projectEvidence';

const data = makeDirectory();
describe('componentes da experiência', () => {
  it('mostra exclusivamente carregamento, erro recuperável ou vazio', () => {
    const retry = () => {};
    const loading = renderToStaticMarkup(
      createElement(DirectoryStatus, { state: { status: 'loading' }, retry }),
    );
    const failed = renderToStaticMarkup(
      createElement(DirectoryStatus, {
        state: { status: 'error', message: 'Serviço indisponível' },
        retry,
      }),
    );
    const empty = renderToStaticMarkup(
      createElement(DirectoryStatus, {
        state: {
          status: 'ready',
          data: { departments: [], people: [], memberships: [], projects: [] },
        },
        retry,
      }),
    );
    expect(loading).toContain('Carregando diretório');
    expect(loading).not.toContain('Tentar novamente');
    expect(failed).toContain('Tentar novamente');
    expect(failed).not.toContain('Carregando diretório');
    expect(empty).toContain('Diretório sem dados');
    expect(empty).not.toContain('Carregando diretório');
  });
  it('renderiza as três identidades e uma alternativa de teclado para cada departamento', () => {
    const login = renderToStaticMarkup(
      createElement(Login, { enter: () => {}, clearError: () => {}, busy: false, error: '', register: () => {} }),
    );
    expect(login.match(/type="radio"/g)).toHaveLength(3);
    const universe = renderToStaticMarkup(createElement(Space, { data }));
    for (const area of data.departments) expect(universe).toContain('>' + area.name + '</button>');
    expect(universe).toContain('Centralizar');
  });
  it('mostra dados de projeto e perfil e limita o controle de edição ao próprio perfil', () => {
    const person = data.people[0]!,
      refresh = async () => {};
    const render = (own: boolean, persistent = false) =>
      renderToStaticMarkup(createElement(Profile, { person, own, persistent, refresh, data }));
    expect(render(true)).toContain('Editar apresentação');
    expect(render(true)).not.toContain('Excluir minha conta');
    expect(render(false, true)).not.toContain('Excluir minha conta');
    const ownProfile = render(true, true);
    expect(ownProfile).toContain('class="danger"');
    expect(ownProfile.indexOf('Excluir minha conta')).toBeGreaterThan(ownProfile.indexOf('Seções do perfil'));
    expect(render(false)).not.toContain('Editar apresentação');
    expect(render(false)).toContain('Checkout integrado');
    expect(render(false)).toContain(person.goal);
    expect(
      renderToStaticMarkup(createElement(Projects, { id: 'projeto-0', data, refresh, onExplore: () => {} })),
    ).toContain(person.name);
    expect(renderToStaticMarkup(createElement(Skills, { data }))).toContain('PostgreSQL');
  });
  it('mostra a área responsável e projeta somente participações visíveis e registradas', () => {
    const projectId = 'projeto-4';
    const page = renderToStaticMarkup(createElement(Projects, {
      id: projectId, data, refresh: async () => {}, onExplore: () => {},
    }));
    expect(page).toContain('Área responsável</strong> · Marketing');
    expect(page).toContain('Explorar no grafo');
    const evidence = projectEvidence(data, [projectId]);
    expect(evidence.departments).toEqual(expect.arrayContaining(['tech', 'mkt']));
    expect(evidence.links.length).toBeGreaterThan(0);
    const outside = data.people.find((p) => !evidence.people.includes(p.id))!;
    const forged = { personId: outside.id, projectId };
    const projection = graph(data, 'evidence', 'Pessoas', {
      ...evidence, people: [...evidence.people, outside.id], links: [...evidence.links, forged],
    });
    expect(projection.links).toHaveLength(evidence.links.length);
    expect(projection.links.every((edge) => data.memberships.some((m) => m.personId === edge.a.id
      && m.projectId === edge.b.id))).toBe(true);
  });
  it('estabiliza uma projeção densa de 150 pessoas com mais de 600 arestas verificáveis', () => {
    const sameArea = { ...data, people: data.people.map((p) => ({ ...p, departmentId: 'dense' })) };
    const { nodes, links } = graph(sameArea, 'dense', 'Pessoas');
    expect(nodes).toHaveLength(150);
    expect(links.length).toBeGreaterThan(600);
    expect(nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y))).toBe(true);
  });
});
