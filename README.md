# YouGraph

Universo de conhecimento corporativo para o Desafio de Inovação YouShop 2027. Demonstração com dados exclusivamente fictícios e prazo em 29 de novembro de 2026, à noite. A primeira etapa contém a fundação da aplicação, uma tela técnica que verifica a conexão com PostgreSQL e as especificações dos fluxos demonstrativos. Consulte o [roadmap](docs/roadmap.md).

## Executar localmente

Requer Node 22.12+ ou 24 LTS, pnpm 12.23.0 e Docker Compose. Para instalar o gerenciador, use `npm install --global pnpm@12.23.0`.

```sh
cp .env.example .env
pnpm install --frozen-lockfile
docker compose up -d --wait db
pnpm db:migrate
pnpm dev
```

Abra `http://127.0.0.1:5173`. A API usa `http://127.0.0.1:3000`. O banco local usa a porta 54329. Os valores da amostra são para uso local. Na implantação, configure `DATABASE_URL` e, se houver endpoint separado, `DIRECT_DATABASE_URL` para migração. Os endpoints de saúde ficam em `/api/health/live` e `/api/health/ready`.

Para servir frontend e API no mesmo processo, use `docker compose up -d --build app` após a migração e abra `http://127.0.0.1:3000`. Encerre um processo dev que esteja nessa porta.

## Verificações

```sh
pnpm check
docker compose config --quiet
npm --prefix tests/e2e install
npm --prefix tests/e2e exec -- playwright install chromium
pnpm test:e2e
```

O smoke Playwright requer PostgreSQL ativo, a migração e os artefatos de `pnpm build`. Ele inicia o servidor empacotado localmente na porta 4173, com uma origem. O [registro da etapa](docs/validacao-fundacao.md) contém os resultados observados nesta preparação.

## Estrutura

- `apps/web` contém React e Vite. `apps/api` contém Express, Prisma e migrations.
- `packages/contracts` centraliza contratos Zod e tipos de frontend e backend.
- `tests/e2e` contém Playwright, instalado separadamente.
- `docs/` contém [requisitos](docs/requisitos.md), [arquitetura](docs/arquitetura.md), [decisões](docs/adr/), [deploy](docs/deploy.md), [contrato de IA](docs/ai/assistente-v1.md) e a [referência](docs/reference/yougraph-v2.6.html). [DESIGN.md](DESIGN.md) orienta a reconstrução.
- `openspec/changes/` contém as entregas. `.agents/skills/` contém seis skills oficiais do OpenSpec e sete especializadas.

O OpenSpec 1.9.0 foi configurado para Codex com `pnpm exec openspec init --tools codex --profile core --no-animation`. Use `$openspec-propose` para uma mudança nova e `$openspec-apply-change` para executar uma mudança aprovada. Para validar as especificações, execute `pnpm spec:check`.

A publicação seguirá a configuração proposta em [deploy demonstrativo](docs/deploy.md), após autorização.
