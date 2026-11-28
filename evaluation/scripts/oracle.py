"""Materializa o gabarito usando somente o catálogo bruto e critérios declarados."""
import csv
from collections import Counter, defaultdict
from hashlib import sha256
from itertools import combinations
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
EVAL = ROOT / 'evaluation'
OWNER = {'colaborador': 'tech-0', 'lideranca': 'prod-2', 'rh': 'rh-0'}
BASE = 'f7de65c2085c5b81a25f92f8da3e1e4c3dfa7797'


def read_source():
    raw = subprocess.check_output(
        ['node', '--experimental-strip-types', str(EVAL / 'scripts/catalog.ts')], cwd=ROOT
    )
    return json.loads(raw), sha256(raw).hexdigest()


def write(path, payload):
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def pairs(values):
    return set(combinations(sorted(set(values)), 2))


class Catalog:
    def __init__(self, data):
        self.people = {p['id']: p for p in data['people']}
        self.projects = {p['id']: p for p in data['projects']}
        self.areas = {d['id']: d['name'] for d in data['departments']}
        self.members = defaultdict(dict)
        for row in data['memberships']:
            person, project = row['personId'], row['projectId']
            assert person in self.people and project in self.projects
            assert person not in self.members[project], 'Participação duplicada'
            self.members[project][person] = row['contribution']
        self.teams = {j: {self.people[p]['departmentId'] for p in members}
                      for j, members in self.members.items()}

    def measures(self):
        memberships = sum(len(rows) for rows in self.members.values())
        collaborations = set().union(*(pairs(rows) for rows in self.members.values()))
        co_skill = defaultdict(set)
        for p, person in self.people.items():
            for skill in person['skills']:
                co_skill[skill].add(p)
        co_skill_pairs = set().union(*(pairs(rows) for rows in co_skill.values()))
        cross = {(p, j) for j, members in self.members.items() for p in members
                 if self.people[p]['departmentId'] != self.projects[j]['departmentId']}
        areas = set().union(*(pairs(team) for team in self.teams.values()))
        directed = {(self.people[p]['departmentId'], self.projects[j]['departmentId']) for p, j in cross}
        people_skills = sum(len(people) for people in co_skill.values())
        project_skills = set().union(*(set(p['technologies']) for p in self.projects.values()))
        inside = sum(self.people[a]['departmentId'] == self.people[b]['departmentId']
                     for a, b in collaborations)
        return {
            'departments': len(self.areas),
            'people': len(self.people),
            'projects': len(self.projects),
            'skills_person_or_project': len(set(co_skill) | project_skills),
            'skills_in_profiles': len(co_skill),
            'technologies_in_projects': len(project_skills),
            'person_skill_links': people_skills,
            'project_skill_links': sum(len(set(p['technologies'])) for p in self.projects.values()),
            'memberships': memberships,
            'contribution_texts': sum(bool(t.strip()) for rows in self.members.values() for t in rows.values()),
            'collaborator_pairs_global': len(collaborations),
            'collaborator_pairs_in_department_canvas': inside,
            'collaborator_pairs_across_departments': len(collaborations) - inside,
            'shared_skill_pairs': len(co_skill_pairs),
            'pairs_union_collaboration_or_shared_skill': len(collaborations | co_skill_pairs),
            'mentorship_offers': sum(p['mentor'] for p in self.people.values()),
            'legacy_goals': sum(bool(p['goal'].strip()) for p in self.people.values()),
            'shared_goals_on_seed': 0,
            'persisted_career_revisions_on_seed': 0,
            'cross_department_projects': sum(len(areas) > 1 for areas in self.teams.values()),
            'cross_responsibility_memberships': len(cross),
            'undirected_department_pairs': sorted(areas),
            'directed_department_pairs': sorted(directed),
            'people_by_department': dict(Counter(p['departmentId'] for p in self.people.values())),
            'project_team_sizes_by_number_of_departments': dict(Counter(map(len, self.teams.values()))),
        }

    def expected(self, case):
        rule = case['oracle']
        if rule is None:
            return {'entity': None, 'ids': []}
        owner = OWNER[case['role']]
        target = rule.get('skill')
        if rule.get('legacyGoal'):
            target = self.people[owner]['goal'].removeprefix('Aprofundar minha prática em ')
        else:
            target = rule.get('skill')
        people = {p for p, row in self.people.items()
                  if ('department' not in rule or row['departmentId'] == rule['department'])
                  and ('person' not in rule or p == rule['person'])
                  and ('role' not in rule or rule['role'] in row['role'])
                  and set(rule.get('skills', [])) <= set(row['skills'])
                  and ('offer' not in rule or (row['mentor'] and rule['offer'] == row['skills'][0]))}
        projects = {j for j, row in self.projects.items()
                    if ('project' not in rule or j == rule['project'])
                    and ('responsible' not in rule or row['departmentId'] == rule['responsible'])
                    and (not rule.get('cross') or len(self.teams[j]) >= 2)
                    and set(rule.get('team', [])) <= self.teams[j]}
        entity = rule['entity']
        links = {(p, j) for j in projects for p in self.members[j] if p in people}
        if entity == 'people':
            ids = {p for p, _ in links} if 'project' in rule else people
        elif entity == 'projects':
            ids = {j for _, j in links} if 'person' in rule else projects
            if target:
                ids = {j for j in ids if target in self.projects[j]['technologies']}
        elif entity == 'links':
            ids = {f'{p}:{j}' for p, j in links}
        else:
            terms = set(rule.get('theme', [target]))
            ids = {p['departmentId'] for p in self.people.values() if terms.intersection(p['skills'])}
        assert case['expected']['minRelevant'] <= len(ids), (case['id'], target, ids)
        assert case['expected']['status'] == 'answered' or not ids, (case['id'], ids)
        output = {'entity': entity, 'ids': sorted(ids)}
        if rule.get('legacyGoal'):
            output.update(ownerGoal=owner, goalText=self.people[owner]['goal'], targetSkill=target)
        if rule.get('team') or rule.get('cross'):
            output['teamAreas'] = rule.get('team') or []
            output['minAreas'] = len(rule['team']) if rule.get('team') else 2
        if case['id'] in ('T01', 'T02', 'T03'):
            person = self.people[rule['person']]
            output.update(trajectory=[*person['trajectory'], person['certificate']],
                          requireMembership=case['id'] == 'T01')
        if case['id'] == 'P04':
            output['requireContribution'] = True
        if case['id'] == 'D03':
            output['requireMentor'] = [p for p, row in self.people.items()
                                       if row['mentor'] and row['skills'][0] == 'React']
        return output

    def spreadsheet(self, directory):
        directory.mkdir(parents=True, exist_ok=True)
        sources = {
            'perfis': [['id', 'nome', 'área', 'cargo', 'competências', 'mentoria', 'trajetória'], *[
                [k, p['name'], self.areas[p['departmentId']], p['role'], ' | '.join(p['skills']),
                 p['skills'][0] if p['mentor'] else '', ' | '.join(p['trajectory'])]
                for k, p in self.people.items()]],
            'projetos': [['id', 'projeto', 'área responsável', 'tecnologias', 'áreas participantes', 'descrição'], *[
                [j, p['name'], self.areas[p['departmentId']], ' | '.join(p['technologies']),
                 ' | '.join(self.areas[d] for d in sorted(self.teams[j])), p['description']]
                for j, p in self.projects.items()]],
            'participacoes': [['projeto_id', 'projeto', 'pessoa_id', 'pessoa', 'área', 'competências', 'contribuição'], *[
                [j, self.projects[j]['name'], k, self.people[k]['name'],
                 self.areas[self.people[k]['departmentId']], ' | '.join(self.people[k]['skills']), text]
                for j, memberships in self.members.items() for k, text in memberships.items()]],
        }
        for name, rows in sources.items():
            with (directory / f'{name}.csv').open('w', encoding='utf-8', newline='') as f:
                csv.writer(f).writerows(rows)


def main():
    raw, digest = read_source()
    catalog = Catalog(raw)
    if len(sys.argv) == 3 and sys.argv[1] == '--csv':
        catalog.spreadsheet(Path(sys.argv[2]))
        return
    assert len(sys.argv) == 1, 'Uso: oracle.py [--csv DIRETÓRIO]'
    cases_path = EVAL / 'dataset/cases.json'
    cases = json.loads(cases_path.read_text(encoding='utf-8'))
    assert len({c['id'] for c in cases}) == len(cases) >= 40
    write(EVAL / 'dataset/ground-truth.json', {
        'implementationCommit': BASE,
        'catalogSha256': digest,
        'casesSha256': sha256(cases_path.read_bytes()).hexdigest(),
        'cases': {case['id']: catalog.expected(case) for case in cases},
    })
    write(EVAL / 'results/catalog.json', {
        'implementationCommit': BASE, 'catalogSha256': digest, **catalog.measures()
    })


if __name__ == '__main__':
    main()
