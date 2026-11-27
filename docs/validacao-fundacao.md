# Validação da fundação em 27/11/2026

| Comando ou checagem | Resultado observado |
| --- | --- |
| `git status --short --branch` em `Repo/` | Repositório sem commits, com os arquivos novos da etapa. |
| `cmp` e `sha256sum` da referência | Cópia byte a byte do HTML recebido. |
| Brave e Firefox headless sobre o HTML local | Brave bloqueado em operações de socket. Firefox encerrou com sinal 11. |
| `node /tmp/yougraph-reference-check.mjs` | Script temporário executou o JavaScript com DOM mínimo. Confirmou login, cinco órbitas, ausência de arestas na Home, prévia, perfil, filtro, consulta simulada e RH. Sem verificação de pixels ou movimento em navegador. |
| `openspec init --tools codex --profile core --no-animation` | CLI oficial 1.9.0 instalou seis skills do Codex. |
| `openspec validate --all --strict --no-interactive` | 11 mudanças aprovadas na validação estrutural. |
| `quick_validate.py` nas sete skills do YouGraph | Sete frontmatters válidos. |
| `pnpm check` em cópia isolada com cache offline | Schema Prisma válido, cliente gerado, builds API/Web/contratos e TypeScript concluídos. Vitest passou em 2 arquivos, com 9 testes de contratos, configuração e integração Express em memória. |
| `initdb` e `postgres --single` | PostgreSQL 18.6 aplicou o SQL inicial e leu um departamento de teste na base temporária. |
| `docker compose config --quiet` | Configuração válida. |
| `pnpm install --offline --frozen-lockfile` | O lock foi lido, mas artefatos necessários do registro faltavam no cache. A instalação limpa permanece pendente. |
| `node apps/api/dist/server.js` com variáveis locais | O processo compilado identificou `EPERM` ao abrir a porta HTTP e retornou código 1. |
| `docker compose up -d --wait db` | Acesso ao socket do Docker negado. |
| `npm --prefix tests/e2e install` e `pnpm test:e2e` | DNS do registro bloqueado e Playwright indisponível. Smoke em navegador pendente. |

A cópia de validação usou as declarações já disponíveis de `@types/react-dom` 19.2.3 e `mysql2` 3.24.5 no lugar do patch 3.24.4 exigido pela CLI Prisma. O adaptador de execução permanece PostgreSQL. Esses ajustes ficaram fora dos manifests e do lockfile do projeto. A checagem HTTP rodou dentro do Express sem abrir portas e injetou o estado do banco. A migração SQL foi verificada em PostgreSQL real em modo de processo único. Ainda falta comprovar a cadeia HTTP, Prisma e PostgreSQL conectados em Compose.

O bootstrap contém somente a tela de saúde, sondas da API, fallback da SPA, schema e migration iniciais. O Universo, login, seed, grafo, perfis, projetos, PDI, RH, adaptador LLM e publicação são entregas registradas no roadmap. Tailwind, Router, Query, Motion e Lucide entram na primeira entrega visual. React Force Graph 2D entra na mudança do grafo.
