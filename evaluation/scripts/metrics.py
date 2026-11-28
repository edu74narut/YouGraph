"""Calcula métricas de recuperação, revisão humana e exportação tabular."""
import argparse
from collections import defaultdict
import csv
import json
import math
from pathlib import Path
from statistics import mean, median, stdev


def ratio(numerator, denominator):
    return {'numerator': numerator, 'denominator': denominator,
            'value': numerator / denominator if denominator else None}


def stats(values):
    values = sorted(values)
    if not values:
        return {'n': 0}
    return dict(n=len(values), mean=mean(values), median=median(values),
                sample_sd=stdev(values) if len(values) > 1 else None,
                min=values[0], max=values[-1], range=values[-1] - values[0],
                p95_nearest_rank=values[math.ceil(.95 * len(values)) - 1])


def measures(counts):
    tp, fp, fn = (counts[k] for k in ('tp', 'fp', 'fn'))
    return {'precision': ratio(tp, tp + fp), 'recall': ratio(tp, tp + fn),
            'f1': ratio(2 * tp, 2 * tp + fp + fn)}


def summarize(rows):
    networks = [call for row in rows for call in row.get('provider', [])]
    usage = {}
    for key in ('inputTokens', 'outputTokens', 'reasoningTokens', 'totalTokens'):
        values = [call[key] for call in networks if isinstance(call.get(key), int)]
        usage[key] = {'observations': len(values), 'total': sum(values) if values else None}
    aligned = [r['counts'] for r in rows if r.get('counts') is not None]
    totals = {k: sum(c[k] for c in aligned) for k in ('tp', 'fp', 'fn')}
    macro = defaultdict(list)
    for case in aligned:
        for name, result in measures(case).items():
            if result['value'] is not None:
                macro[name].append(result['value'])
    abstentions = [r['abstention'] for r in rows if r.get('abstention') is not None]
    graph = [r['graph'] for r in rows if r.get('graph')]
    return {
        'cases': len(rows),
        'comparisonSets': len(aligned),
        'exampleCasesWithPartialCoverage': sum(bool(r.get('partialCoverage')) for r in rows),
        'counts': totals, 'micro': measures(totals),
        'macro': {k: ratio(sum(macro[k]), len(macro[k])) for k in ('precision', 'recall', 'f1')},
        'taskSuccess': ratio(sum(r['pass'] for r in rows), len(rows)),
        'correctAbstention': ratio(sum(abstentions), len(abstentions)),
        'graphActionValidity': ratio(sum(g['valid'] for g in graph), sum(g['total'] for g in graph)),
        'restoreContractValidity': ratio(sum(g.get('restore', {}).get('valid', 0) for g in graph),
                                         sum(g.get('restore', {}).get('total', 0) for g in graph)),
        'latencyMs': stats([r['elapsedMs'] for r in rows if 'elapsedMs' in r]),
        'directoryMs': stats([r['directoryMs'] for r in rows if 'directoryMs' in r]),
        'providerLatencyMs': stats([p['elapsedMs'] for p in networks]),
        'externalCalls': len(networks), 'simulatedCalls': sum(r.get('simulatedCalls', 0) for r in rows),
        'usage': usage,
        'failedTasks': {r['id']: r.get('errors', []) for r in rows if not r['pass']},
        'rateLimited': sum(r.get('httpStatus') == 429 for r in rows),
        'taskSuccessSensitivityWithoutD03': ratio(sum(r['pass'] for r in rows if r['id'] != 'D03'),
                                                  sum(r['id'] != 'D03' for r in rows)),
    }


def csv_rows(path):
    with open(path, newline='', encoding='utf-8-sig') as handle:
        return list(csv.DictReader(handle))


def qualitative(review_path, claims_path):
    reviews = {}
    dimensions = ('correcao', 'fundamentacao', 'relevancia', 'clareza', 'contexto')
    for row in csv_rows(review_path):
        key = (row['run_id'], row['case_id'], row['reviewer_id'])
        assert all(key) and key not in reviews
        for dimension in dimensions:
            assert row[dimension] in ('', '0', '1', '2')
        assert row['justificativa']
        reviews[key] = row
    claims = defaultdict(list)
    seen = set()
    for row in csv_rows(claims_path):
        key = (row['run_id'], row['case_id'], row['reviewer_id'])
        claim_key = (*key, row['claim_id'])
        assert key in reviews and claim_key not in seen and row['fonte_e_justificativa']
        seen.add(claim_key)
        state = row['classe']
        assert state in ('sustentada', 'sem_suporte', 'contradita', 'inventada', 'nao_avaliavel')
        if state != 'nao_avaliavel':
            claims[key].append(state)
    partitions = defaultdict(list)
    for key in reviews:
        partitions[(key[0], key[2])].append(key)
    result = {}
    for (run, reviewer), keys in partitions.items():
        fact = [s for k in keys for s in claims[k]]
        result.setdefault(run, {})[reviewer] = {
            'reviewed': len(keys), 'excludedNoEvaluableClaim': sum(not claims[k] for k in keys),
            'groundedness': ratio(fact.count('sustentada'), len(fact)),
            'unsupportedClaimRate': ratio(len(fact) - fact.count('sustentada'), len(fact)),
            'hallucinationRate': ratio(
                sum(any(s in ('inventada', 'contradita') for s in claims[k]) for k in keys),
                sum(bool(claims[k]) for k in keys)),
            'rubric': {d: stats([int(reviews[k][d]) for k in keys if reviews[k][d] != ''])
                       for d in dimensions},
        }
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('results', nargs='*', type=Path)
    parser.add_argument('--csv', type=Path)
    parser.add_argument('--review')
    parser.add_argument('--claims')
    args = parser.parse_args()
    if bool(args.review) != bool(args.claims):
        parser.error('Forneça --review e --claims juntos.')
    summary, export = {}, []
    for path in args.results:
        run = json.loads(path.read_text(encoding='utf-8'))
        rows = run['responses']
        group = run['group']
        if group == 'real':
            phase = run['configuration']['phase'].removeprefix('--')
            group = f'real_{phase}'
        if group in summary:
            parser.error('Use um arquivo por grupo ou fase por agregação.')
        summary[group] = summarize(rows)
        if run['group'] == 'real':
            summary[group].update(blocker=run.get('blocker'), stopped=run.get('stopped'))
        if group == 'mock':
            summary[group]['providerCalled'] = summarize([r for r in rows if r.get('simulatedCalls')])
            summary[group]['noProvider'] = summarize([r for r in rows if not r.get('simulatedCalls')])
        elif group == 'demo':
            summary[group]['deliberatelyLocalCareer'] = summarize([r for r in rows if r['id'] in ('D01', 'D02')])
        for r in rows:
            export.append([group, r['id'], r['category'], r['pass'], round(r.get('elapsedMs', 0), 3)
                           if 'elapsedMs' in r else '', ';'.join(r.get('errors', [])),
                           *(r.get('counts') or dict(tp='', fp='', fn='')).values()])
    if args.csv:
        with args.csv.open('w', newline='', encoding='utf-8') as handle:
            writer = csv.writer(handle, lineterminator="\n")
            writer.writerow(['group', 'case_id', 'categoria', 'aprovado', 'ms', 'falhas', 'tp', 'fp', 'fn'])
            writer.writerows(export)
    if args.review:
        summary['humanReview'] = qualitative(args.review, args.claims)
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
