"""Pontua as respostas e calcula diferenças pareadas no benchmark humano."""
import argparse
from collections import defaultdict
import json
from pathlib import Path

from metrics import csv_rows, ratio, stats

TASKS = Path(__file__).resolve().parent.parent / 'dataset/benchmark-tasks.json'
VARIANTS = {v['id']: (family['family'], v) for family in json.loads(TASKS.read_text(encoding='utf-8'))
            for v in family['variants']}
STRATEGIES = ('A', 'B', 'C')
MEASURES = ('elapsed_s', 'interactions', 'profiles', 'queries', 'correction', 'completeness')


def score(row):
    task, variant = VARIANTS[row['variant_id']]
    strategy = row['strategy']
    status = row['outcome']
    if strategy not in STRATEGIES or status not in ('respondida', 'sem_registro', 'tempo_esgotado', 'interrompida'):
        raise ValueError('Estratégia ou desfecho inválidos.')
    if not all(row[name].strip() for name in ('participant_id', 'round', 'familiarity',
                                            'viewport', 'network', 'device', 'condition')):
        raise ValueError('Faltam dados do participante pseudonimizado ou das condições.')
    data = {k: int(row[k]) for k in ('interactions', 'profiles', 'queries')}
    data['elapsed_s'] = float(row['elapsed_s'])
    if not all(0 <= n < float('inf') for n in data.values()):
        raise ValueError('Tempo e contagens devem ser finitos e não negativos.')
    found = set(filter(None, (part.strip() for part in row['answer_ids'].split(';'))))
    relevant = set(variant['expectedIds'])
    if relevant:
        tp = len(found & relevant)
        correctness = tp / len(found) if found else 0
        completeness = min(1, tp / variant['minimum'])
        success = status == 'respondida' and correctness == 1 and completeness == 1
    else:
        success = status == 'sem_registro' and not found
        correctness = completeness = int(success)
    return {**data, 'correction': correctness, 'completeness': completeness, 'success': success,
            'status': status, 'family': task, 'strategy': strategy, 'variant': variant['id'],
            'pair': (row['participant_id'], row['round'], task)}


def analyze(rows):
    scores = [score(row) for row in rows]
    groups = {s: [row for row in scores if row['strategy'] == s] for s in STRATEGIES}
    paired = defaultdict(dict)
    for row in scores:
        group = paired[row['pair']]
        if row['strategy'] in group or any(prev['variant'] == row['variant'] for prev in group.values()):
            raise ValueError('Estratégia duplicada ou variante repetida na mesma família pareada.')
        group[row['strategy']] = row
    result = {'participants': len({r['participant_id'] for r in rows}), 'attempts': len(rows), 'strategies': {}}
    for strategy, attempts in groups.items():
        success = [r for r in attempts if r['success']]
        result['strategies'][strategy] = {
            'success': ratio(len(success), len(attempts)),
            'allAttempts': {m: stats([r[m] for r in attempts]) for m in MEASURES},
            'successfulAttempts': {m: stats([r[m] for r in success]) for m in MEASURES},
            'interrupted': sum(r['status'] == 'interrompida' for r in attempts),
        }
    result['paired'] = {}
    for first, second in [('A', 'B'), ('A', 'C'), ('B', 'C')]:
        joint = [(row[first], row[second]) for row in paired.values() if first in row and second in row]
        valid = [(a, b) for a, b in joint if a['success'] and b['success']]
        result['paired'][first + '_' + second] = {
            'matchedAttempts': len(joint), 'matchedSuccessful': len(valid),
            'matchedSuccessDifference': stats([int(b['success']) - int(a['success']) for a, b in joint]),
            'reductions': {m: stats([a[m] - b[m] for a, b in valid])
                           for m in ('elapsed_s', 'interactions', 'profiles', 'queries')},
            'timeReductionPercent': stats([(a['elapsed_s'] - b['elapsed_s']) / a['elapsed_s'] * 100
                                          for a, b in valid if a['elapsed_s'] > 0]),
            'absolutePairedTimes': [{'reference_s': a['elapsed_s'], 'observed_s': b['elapsed_s']}
                                    for a, b in valid],
        }
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('collection')
    args = parser.parse_args()
    print(json.dumps(analyze(csv_rows(args.collection)), ensure_ascii=False, indent=2))
