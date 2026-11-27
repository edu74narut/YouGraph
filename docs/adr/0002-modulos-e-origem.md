# ADR 0002 — Monorepo e origem única

**Status** Aceito para a fundação.

O YouGraph começa com um monólito modular. Express e React têm processos distintos em desenvolvimento. Em produção, o processo Express serve arquivos compilados da SPA e a API sob `/api`. Um domínio simplifica cookies e dispensa CORS para a UI. O mesmo artefato pode rodar em Compose e num serviço Node persistente. Assets estáticos podem migrar depois para CDN, após medir necessidade.

pnpm Workspaces reduz duplicação e usa um lockfile para frontend, backend e contratos. Vitest cobre contratos e integração Express sem sockets. Playwright cobre navegador com o build servido em um processo separado e está em `tests/e2e`, instalado à parte para evitar downloads de navegador no ambiente de execução da aplicação.

[Express](https://expressjs.com/en/5x/api/) · [Vite](https://vite.dev/guide/) · [Playwright](https://playwright.dev/docs/intro)
