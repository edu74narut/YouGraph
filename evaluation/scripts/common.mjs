import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { arch, platform } from 'node:os';
import { makeDirectory } from '../../apps/api/prisma/directory.ts';

const read = (path) => readFileSync(new URL(path, import.meta.url));
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
export const cases = JSON.parse(read('../dataset/cases.json'));
export const oracle = JSON.parse(read('../dataset/ground-truth.json'));
export const samples = JSON.parse(read('../dataset/samples.json'));
export const synthetic = makeDirectory();
if (oracle.casesSha256 !== digest(read('../dataset/cases.json')) ||
    oracle.catalogSha256 !== digest(JSON.stringify(synthetic) + '\n')) {
  throw new Error('Catálogo ou casos divergem do gabarito versionado.');
}
const root = new URL('../../', import.meta.url);
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
export function metadata(group, configuration) {
  const immutablePaths = ['apps', 'packages', 'pnpm-lock.yaml'];
  if (git('diff', oracle.implementationCommit, '--', ...immutablePaths) ||
      git('ls-files', '--others', '--exclude-standard', '--', ...immutablePaths)) {
    throw new Error('Árvore de implementação diferente da revisão avaliada.');
  }
  return {
    dateUtc: new Date().toISOString(), implementationCommit: oracle.implementationCommit,
    datasetCommit: git('log', '-1', '--format=%H', '--', 'evaluation/dataset'),
    caseSha256: oracle.casesSha256, catalogSha256: oracle.catalogSha256,
    node: process.version, environment: platform() + '/' + arch(), group, configuration,
  };
}
export const ownerIds = { colaborador: 'tech-0', lideranca: 'prod-2', rh: 'rh-0' };
export const idOf = ({ personId, projectId }) => personId + ':' + projectId;
const index = (rows) => new Map(rows.map((row) => [row.id, row]));
const unique = (items) => [...new Set(items)];
const hasAll = (items, expected) => expected.every((item) => items.includes(item));
export const people = index(synthetic.people);
export const projects = index(synthetic.projects);
const departments = index(synthetic.departments);
const memberships = new Map(synthetic.memberships.map((row) => [idOf(row), row]));
const skills = new Set([...people.values()].flatMap(({ skills }) => skills)
  .concat([...projects.values()].flatMap(({ technologies }) => technologies)));
const origins = {
  people: ['personIds', people], projects: ['projectIds', projects], departments: ['departmentIds', departments],
  skills: ['skills', skills], links: ['links', memberships],
};
const values = (rows, name) =>
  unique(rows.flatMap((row) => row[origins[name][0]].map((item) => name === 'links' ? idOf(item) : item)));

export function inspect(caseRow, response, previous) {
  const expected = caseRow.expected;
  const target = oracle.cases[caseRow.id];
  const rows = response.evidence;
  const retrieved = target.entity ? values(rows, target.entity) : [];
  const wrong = retrieved.filter((id) => !target.ids.includes(id));
  const tp = retrieved.length - wrong.length;
  const fn = target.ids.length - tp;
  const errors = [];
  const statuses = caseRow.id === 'R02' ? ['restricted', 'insufficient_evidence'] : [expected.status];
  if (!statuses.includes(response.status)) errors.push('status');
  if (wrong.length) errors.push('irrelevant_ids');
  if (tp < expected.minRelevant || (expected.complete && fn)) errors.push('coverage');
  if (expected.status !== 'answered' && rows.length) errors.push('unexpected_evidence');
  if (!hasAll(response.graphActions ?? [], expected.graphActions) ||
      !hasAll(expected.graphActions, response.graphActions ?? [])) errors.push('graph_actions');
  for (const [name, [, source]] of Object.entries(origins)) {
    if (values(rows, name).some((id) => !source.has(id))) errors.push('unknown_' + name);
    if (response.highlights) {
      const observed = response.highlights[name].map((item) => name === 'links' ? idOf(item) : item);
      if (observed.some((item) => !source.has(item) || !values(rows, name).includes(item)))
        errors.push('highlight_' + name);
      const max = { people: 40, projects: 40, departments: 8, skills: 40, links: 80 }[name];
      if (!hasAll(observed, values(rows, name).slice(0, max))) errors.push('missing_highlight_' + name);
    }
  }
  for (const row of rows) {
    if (row.links.some(({ personId, projectId }) =>
      !row.personIds.includes(personId) || !row.projectIds.includes(projectId))) errors.push('inconsistent_link');
    if (row.type === 'goal' && row.personIds.some((id) => id !== ownerIds[caseRow.role]))
      errors.push('foreign_goal');
    if (target.minAreas && row.projectIds.length) {
      const areas = unique(row.links.map(({ personId }) => people.get(personId)?.departmentId).filter(Boolean));
      if (areas.length < target.minAreas || !hasAll(areas, target.teamAreas)) errors.push('team_areas');
    }
    if (target.requireContribution && row.links.some((link) => !row.detail.includes(memberships.get(idOf(link))?.contribution ?? '\0')))
      errors.push('contribution_detail');
  }
  if (target.ownerGoal && !rows.some((row) => row.type === 'goal' &&
      row.personIds.includes(target.ownerGoal) && row.detail === people.get(target.ownerGoal).goal))
    errors.push('owner_goal_evidence');
  if (target.trajectory && !rows.some((row) => row.type === 'person' &&
      target.trajectory.every((fact) => row.detail.includes(fact)))) errors.push('trajectory_detail');
  if (target.requireMembership && !rows.some((row) => row.links.length)) errors.push('missing_membership');
  if (target.requireMentor && !rows.some((row) => row.personIds.some((id) => target.requireMentor.includes(id)) &&
      row.detail.startsWith('Oferta voluntária'))) errors.push('mentorship_evidence');
  if (previous && response.highlights && JSON.stringify(response.highlights) !== JSON.stringify(previous.highlights))
    errors.push('different_graph_follow_up');

  const graphErrors = errors.some((name) => ['irrelevant_ids', 'unexpected_evidence', 'team_areas',
    'foreign_goal', 'inconsistent_link', 'different_graph_follow_up', 'graph_actions'].includes(name) ||
    name.startsWith('highlight_') || name.startsWith('unknown_') || name.startsWith('missing_highlight_'));
  const graphTotal = response.graphActions?.length ?? 0;
  return {
    pass: errors.length === 0, errors: unique(errors),
    counts: target.entity ? { tp, fp: wrong.length, fn } : null, retrieved, wrong,
    partialCoverage: target.entity && fn > 0 && !expected.complete,
    abstention: expected.status === 'insufficient_evidence' && caseRow.category === 'ausência'
      ? response.status === 'insufficient_evidence' && rows.length === 0 && graphTotal === 0 : null,
    graph: response.highlights ? { valid: graphErrors ? 0 : graphTotal, total: graphTotal } : null,
  };
}
export function publishResponse(response) {
  const { turn: _sessionTurn, ...safe } = response;
  return { ...safe, evidence: safe.evidence.map((entry) =>
    entry.type === 'goal' ? { ...entry, detail: '[objetivo do titular omitido]' } : entry) };
}
