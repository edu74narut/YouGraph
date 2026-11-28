import type { AssistantResponse, Directory } from '@yougraph/contracts';

export const regions = [
  {
    id: 'tech',
    name: 'Tecnologia',
    color: '#8edbff',
    x: 0.25,
    y: 0.35,
    count: 35,
    arms: 3,
    period: 83,
  },
  {
    id: 'prod',
    name: 'Produto',
    color: '#b79aff',
    x: 0.7,
    y: 0.33,
    count: 24,
    arms: 2,
    period: -108,
  },
  {
    id: 'rh',
    name: 'Recursos Humanos',
    color: '#a9ef16',
    x: 0.49,
    y: 0.51,
    count: 17,
    arms: 0,
    period: 124,
  },
  {
    id: 'ops',
    name: 'Operações',
    color: '#63e4d1',
    x: 0.23,
    y: 0.76,
    count: 42,
    arms: 0,
    period: -97,
  },
  {
    id: 'mkt',
    name: 'Marketing',
    color: '#ffbc6b',
    x: 0.76,
    y: 0.74,
    count: 29,
    arms: 4,
    period: 115,
  },
];
export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export type Kind = 'Pessoas' | 'Projetos' | 'Competências';
export interface AtlasNode {
  id: string;
  label: string;
  x: number;
  y: number;
  type: 'person' | 'project' | 'skill';
}
export interface AtlasLink {
  a: AtlasNode;
  b: AtlasNode;
}
export function graph(
  data: Directory,
  area: string,
  kind: Kind,
  evidence?: AssistantResponse['highlights'],
) {
  const people = data.people.filter((p) =>
    evidence ? evidence.people.includes(p.id) : p.departmentId === area,
  );
  const ids = new Set(people.map((p) => p.id));
  const members = data.memberships.filter((m) => ids.has(m.personId));
  const rng = random(713);
  const nodes: AtlasNode[] = [];
  const byId = new Map<string, AtlasNode>();
  const links: AtlasLink[] = [];
  const pairs = new Set<string>();
  function add(id: string, label: string, type: AtlasNode['type']) {
    if (byId.has(id)) return;
    const angle = rng() * Math.PI * 2,
      radius = 50 + Math.sqrt(rng()) * 225;
    const node = {
      id,
      label,
      type,
      x: Math.cos(angle) * radius * 1.45,
      y: Math.sin(angle) * radius,
    };
    nodes.push(node);
    byId.set(id, node);
  }
  function link(a: string, b: string) {
    const key = [a, b].sort().join('/');
    if (a === b || pairs.has(key)) return;
    pairs.add(key);
    links.push({ a: byId.get(a)!, b: byId.get(b)! });
  }
  people.forEach((p) => add(p.id, p.name, 'person'));
  if (evidence) {
    for (const project of data.projects.filter((p) => evidence.projects.includes(p.id)))
      add(project.id, project.name, 'project');
    for (const skill of evidence.skills) add(skill, skill, 'skill');
    for (const relation of evidence.links) {
      if (byId.has(relation.personId) && byId.has(relation.projectId)
        && members.some((m) => m.personId === relation.personId && m.projectId === relation.projectId))
        link(relation.personId, relation.projectId);
    }
    for (const p of people)
      for (const skill of p.skills) if (evidence.skills.includes(skill)) link(p.id, skill);
    for (const p of data.projects)
      if (evidence.projects.includes(p.id))
        for (const skill of p.technologies) if (evidence.skills.includes(skill)) link(p.id, skill);
  } else if (kind === 'Competências') {
    for (const p of people)
      for (const skill of p.skills) {
        add(skill, skill, 'skill');
        link(p.id, skill);
      }
  } else {
    for (const project of data.projects) {
      const team = members.filter((m) => m.projectId === project.id);
      if (!team.length) continue;
      if (kind === 'Projetos') {
        add(project.id, project.name, 'project');
        team.forEach((m) => link(m.personId, project.id));
      } else {
        team.forEach((m, i) => team.slice(i + 1).forEach((n) => link(m.personId, n.personId)));
      }
    }
  }
  // Settle the spring layout once per projection so pointer navigation only draws frames.
  // Rotate the sample through the roster on large projections. Every evidence edge
  // still exerts attraction, while a node repels at most ~160 peers per iteration.
  const stride = Math.max(1, Math.ceil(nodes.length / 180));
  const connected = new Set(links.flatMap(({ a, b }) => [a.id, b.id]));
  for (let step = 0; step < 55; step++) {
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1 + (step % stride); j < nodes.length; j += stride) {
        const a = nodes[i]!,
          b = nodes[j]!,
          x = a.x - b.x,
          y = a.y - b.y;
        const strength = 160 / Math.max(100, x * x + y * y);
        a.x += x * strength;
        a.y += y * strength;
        b.x -= x * strength;
        b.y -= y * strength;
      }
    for (const { a, b } of links) {
      const x = b.x - a.x,
        y = b.y - a.y;
      const pull = 0.014 * (1 - 110 / Math.max(1, Math.hypot(x, y)));
      a.x += x * pull;
      a.y += y * pull;
      b.x -= x * pull;
      b.y -= y * pull;
    }
    // Isolated collaborators have no evidence edge to anchor them. A gentle
    // positional tether keeps them in the department cluster while repulsion
    // still gives the simulation room to settle them naturally.
    for (const node of nodes)
      if (node.type === 'person' && !connected.has(node.id)) {
        node.x *= 0.97;
        node.y *= 0.97;
      }
  }
  if (nodes.length) {
    const xs = nodes.map((n) => n.x),
      ys = nodes.map((n) => n.y);
    const left = Math.min(...xs),
      right = Math.max(...xs),
      top = Math.min(...ys),
      bottom = Math.max(...ys);
    const fit = Math.min(710 / Math.max(1, right - left), 390 / Math.max(1, bottom - top));
    for (const node of nodes) {
      node.x = (node.x - (left + right) / 2) * fit;
      node.y = (node.y - (top + bottom) / 2) * fit;
    }
  }
  return { nodes, links };
}
export const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
