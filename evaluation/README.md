# F05 · Avaliação experimental do YouGraph

## Encerramento F05.1

[Registro final da rodada](results/closure-f051.md). A bateria real foi tentada e parou no DNS antes de enviar chamadas. Para retomar, use somente a base exclusiva descrita abaixo. Se o contêiner já existir, confirme nome, imagem, porta e credenciais da base de avaliação antes de reutilizá-lo. Quando Playwright e Chromium já estiverem presentes, pule a instalação.

O diretório convencional pode ser exportado com `python evaluation/scripts/oracle.py --csv evaluation/work/diretorio`. As tarefas, fichas, cronômetro e análise estão no [protocolo humano](protocols/human-benchmark.md). A revisão de afirmações segue a [rubrica](protocols/ai-evaluation.md). Esses procedimentos usam dados sintéticos e ficam separados da homologação técnica.

Revisão da aplicação avaliada: `f7de65c2085c5b81a25f92f8da3e1e4c3dfa7797`. Data da rodada: 28 de novembro de 2026, UTC. O conjunto de IA foi fixado em `52de851` antes da bateria. `e24dfbf` omitiu o texto de dois objetivos sintéticos do arquivo de gabarito e preservou as regras de aprovação. A avaliação não alterou a aplicação.

- [Relatório técnico](reports/technical-report.md) · [Resumo executivo](reports/executive-summary.md) · [Evidências para apresentação](reports/presentation-evidence.md)
- [Protocolo de IA e rubrica](protocols/ai-evaluation.md) · [Benchmark humano](protocols/human-benchmark.md) · [Matriz de segurança](reports/security-matrix.md)
- [Software](results/software.json) · [Catálogo](results/catalog.json) · [Métricas](results/metrics.json) · [CSV por caso](results/cases.csv)

## Reproduzir recuperação e integração simulada

Execute da raiz do repositório com Node 22.23.1, pnpm 12.23.0 e Python 3.10+. As execuções locais usam somente o gerador do seed e os módulos compilados. Prepare o build a partir da mesma revisão.

```sh
pnpm check
python evaluation/scripts/oracle.py
git diff --exit-code -- evaluation/dataset/ground-truth.json evaluation/results/catalog.json
mkdir -p evaluation/work
for group in tools demo mock; do
  evaluation/scripts/run.sh "$group" > "evaluation/work/$group.json" || break
done
python evaluation/scripts/metrics.py --csv evaluation/work/cases.csv \
  evaluation/work/tools.json evaluation/work/demo.json evaluation/work/mock.json \
  > evaluation/work/metrics.json
```

## PostgreSQL exclusivo e testes de navegador

No terminal com Docker e acesso a sockets, crie um PostgreSQL novo, vinculado somente a loopback. O script de guarda confirma host, porta e nome. Mantenha as variáveis desse shell para os demais comandos.

```bash
export POSTGRES_PASSWORD=$(openssl rand -hex 18)
docker run --rm --detach --name yougraph-f05-pg --publish 127.0.0.1:55439:5432 \
  --env POSTGRES_USER=yougraph --env POSTGRES_PASSWORD --env POSTGRES_DB=yougraph_f05 \
  postgres:18.6-bookworm
docker exec yougraph-f05-pg pg_isready -h 127.0.0.1 -U yougraph -d yougraph_f05
# Aguarde a prontidão antes de continuar.
export YG_EVAL_DB_URL="postgresql://yougraph:${POSTGRES_PASSWORD}@127.0.0.1:55439/yougraph_f05"
node evaluation/scripts/guard-db.mjs --check
export DATABASE_URL="$YG_EVAL_DB_URL" DIRECT_DATABASE_URL="$YG_EVAL_DB_URL"
pnpm db:migrate
pnpm db:seed
F04_TEST_DATABASE_URL="$YG_EVAL_DB_URL" AI_TEST_DATABASE_URL="$YG_EVAL_DB_URL" pnpm test

npm --prefix tests/e2e install --no-package-lock
npm --prefix tests/e2e exec -- playwright install chromium
AI_ENABLED=false pnpm test:e2e
```

A suíte navega em desktop e 390 px. O teste F05 adiciona centralização com movimento normal, interrupção por teclado, cliques repetidos e favicon. Os demais fluxos estão em [foundation.spec.ts](../tests/e2e/foundation.spec.ts). [O roteiro visual](protocols/browser-validation.md) cobre fluidez, legibilidade e painéis em ambas as preferências de movimento. O teste de quadro e p95 visual previsto na arquitetura requer equipamento documentado.

## Smokes

Com o banco exclusivo preparado, inicie em um terminal `AI_ENABLED=false NODE_ENV=production HOST=127.0.0.1 PORT=3000 APP_ORIGIN=http://127.0.0.1:3000 pnpm start`. Em outro terminal na raiz:

```sh
node evaluation/scripts/smoke.mjs --local
AI_SMOKE_URL=http://127.0.0.1:3000 node scripts/ai-smoke.mjs
node evaluation/scripts/smoke.mjs --public
```

O smoke público faz apenas GET de página, favicon e saúde, sem sessão ou carga do catálogo. Nenhum comando de preparação desta avaliação aponta para a produção.

## Groq real

Use o mesmo banco local exclusivo, com o build da aplicação. Confira o saldo e a janela de limites no [painel da organização Groq](https://console.groq.com/settings/limits). O terminal de avaliação para a versão real não exige iniciar `pnpm start`, pois o runner sobe a API em loopback.

```bash
mkdir -p evaluation/work
read -rs -p 'Chave Groq de avaliação: ' AI_API_KEY
printf '\n'
export AI_API_KEY
evaluation/scripts/run.sh real --initial > evaluation/work/real-initial.json
# Revise a consulta mínima, as falhas e o saldo. Se a fase estiver completa e houver cota:
evaluation/scripts/run.sh real --expand > evaluation/work/real-expand.json
unset AI_API_KEY
python evaluation/scripts/metrics.py evaluation/work/real-initial.json evaluation/work/real-expand.json \
  > evaluation/work/real-metrics.json
```

Se ocorrer 429, o runner registra `Retry-After` e para. Aguarde o prazo e preserve o resultado parcial. Registre uma nova execução com data, motivo e mesmos critérios. Não substitua falhas da primeira execução por sucessos da segunda. O arquivo de preflight desta rodada registra 0 chamadas ao provedor.

## Revisão humana e exportação

```sh
cp evaluation/templates/human-review.csv evaluation/work/review.csv
cp evaluation/templates/claims.csv evaluation/work/claims.csv
python evaluation/scripts/metrics.py --review evaluation/work/review.csv \
  --claims evaluation/work/claims.csv evaluation/work/real-initial.json > evaluation/work/review-metrics.json

python evaluation/scripts/oracle.py --csv evaluation/work/diretorio
cp evaluation/templates/benchmark-collection.csv evaluation/work/coleta.csv
# Depois da sessão humana
python evaluation/scripts/benchmark.py evaluation/work/coleta.csv > evaluation/work/benchmark.json
```

Ao encerrar a avaliação, pare o contêiner exclusivo criado acima com `docker stop yougraph-f05-pg`. Preserve resultados agregados e registre a procedência antes de versionar novas evidências. Guarde planilhas preenchidas em `evaluation/work/`, que é ignorado pelo Git.
