#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.."
baseline=$(node -p 'require("./evaluation/dataset/ground-truth.json").implementationCommit')
git diff --quiet "$baseline" -- apps packages pnpm-lock.yaml
test -z "$(git ls-files --others --exclude-standard -- apps packages pnpm-lock.yaml)"
ai_dataset=(evaluation/dataset/{cases,ground-truth,samples}.json)
git diff --quiet HEAD -- "${ai_dataset[@]}"
export YG_EVAL_DATASET_COMMIT
YG_EVAL_DATASET_COMMIT=$(git log -1 --format=%H -- "${ai_dataset[@]}")
case "${1:-}" in
  tools|demo|mock) exec node --experimental-strip-types evaluation/scripts/local.mjs "$1" ;;
  real) shift; exec node --experimental-strip-types evaluation/scripts/real.mjs "$@" ;;
  *) printf '%s\n' 'Uso: run.sh tools|demo|mock|real [--initial|--expand]' >&2; exit 2 ;;
esac
