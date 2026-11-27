# YouGraph

Universo de conhecimento corporativo para o Desafio de Inovação YouShop 2027. Demonstração com dados exclusivamente fictícios e prazo em 29 de novembro de 2026, à noite. O F01 traz entrada demonstrativa, universo em Canvas, perfis, projetos, competências, carreira e visão de RH. A consulta contextual apresenta evidências do diretório sintético. Consulte o [roadmap](docs/roadmap.md).

## Executar localmente

Requer Node 22.12+ ou 24 LTS, pnpm 12.23.0 e Docker Compose. Para instalar o gerenciador, use `npm install --global pnpm@12.23.0`.

```sh
test -e .env || cp .env.example .env
pnpm install --frozen-lockfile
docker compose up -d --wait db
pnpm demo:dev
```

`pnpm demo:dev` aplica migrations pendentes, executa o seed idempotente e só então inicia os servidores. Para uma base já preparada, use `pnpm dev`. Abra `http://127.0.0.1:5173`. A API usa `http://127.0.0.1:3000`. O banco local usa a porta 54329. Os valores da amostra são para uso local. Na implantação, configure `DATABASE_URL` e, se houver endpoint separado, `DIRECT_DATABASE_URL` para migração. Os endpoints de saúde ficam em `/api/health/live` e `/api/health/ready`.

Para servir frontend e API no mesmo processo, use `docker compose up -d --build app` após a migração e o seed e abra `http://127.0.0.1:3000`. Encerre um processo dev que esteja nessa porta.

O [relatório do F01](docs/f01.md) reúne os arquivos, verificações e pendências da entrega.

## Testar o F01

Escolha uma identidade, clique em **Explorar universo** e entre em Tecnologia. A opção **Lista** também permite selecionar departamentos ou pessoas pelo teclado. Busque Mariana Alves, abra o perfil e consulte um dos projetos. No assistente, experimente “Quem tem React e participou do checkout?”. A opção RH habilita a visão organizacional.

O catálogo vem do PostgreSQL. As alterações demonstrativas de perfil, progresso e contribuições são privadas para a sessão e expiram em quatro horas ou na reinicialização do processo. O assistente desta etapa usa recuperação determinística sobre o diretório autorizado.

### Outra conta

Pelo link **Sua conta não está aqui? Entre com outra conta.**, use uma das identidades públicas da demonstração. A senha fictícia das três é `Universo2027!`.

| Papel | E-mail |
| --- | --- |
| Colaborador | `mariana.alves@yougraph.example` |
| Liderança | `lucas.lima@yougraph.example` |
| RH | `mariana.lima@yougraph.example` |

Se o diretório falhar durante uma reinicialização, use **Tentar novamente** depois que a API voltar. Sessões em memória expiram quando o processo reinicia. Nesse caso o login volta a aparecer. Um banco acessível pode ainda precisar das tabelas da segunda migration. O terminal da API identifica esse caso pelo código Prisma `P2021` e pelo modelo afetado. Consulte a [validação do F01.1](docs/f01-1.md).

### Impeccable no Codex

Execute na raiz do repositório:

```sh
pnpm design:install
```

O comando fixa a versão 4.11.1 do instalador oficial, seleciona Codex e instala somente neste projeto. Recarregue o Codex e use `$impeccable critique` ou `$impeccable audit` com a tela em questão. O contexto está em [PRODUCT.md](PRODUCT.md) e [DESIGN.md](DESIGN.md). [Instalação oficial](https://impeccable.style/tutorials/getting-started/).

## Verificações

```sh
pnpm check
docker compose config --quiet
npm --prefix tests/e2e install
npm --prefix tests/e2e exec -- playwright install chromium
pnpm test:e2e
```

O smoke Playwright requer PostgreSQL ativo, a migração, o seed e os artefatos de `pnpm build`. Ele inicia o servidor empacotado localmente na porta 4173, com uma origem. A suíte salva capturas de login, universo e prévia no diretório de resultados quando executada com sucesso. O [registro da fundação](docs/validacao-fundacao.md) contém os resultados observados nesta preparação.

## Estrutura

- `apps/web` contém React e Vite. `apps/api` contém Express, Prisma e migrations.
- `packages/contracts` centraliza contratos Zod e tipos de frontend e backend.
- `tests/e2e` contém Playwright, instalado separadamente.
- `docs/` contém [requisitos](docs/requisitos.md), [arquitetura](docs/arquitetura.md), [decisões](docs/adr/), [deploy](docs/deploy.md), [contrato de IA](docs/ai/assistente-v1.md) e a [referência](docs/reference/yougraph-v2.6.html). [DESIGN.md](DESIGN.md) orienta a reconstrução.
- `openspec/changes/` contém as entregas. `.agents/skills/` contém seis skills oficiais do OpenSpec e sete especializadas.

O OpenSpec 1.9.0 foi configurado para Codex com `pnpm exec openspec init --tools codex --profile core --no-animation`. Use `$openspec-propose` para uma mudança nova e `$openspec-apply-change` para executar uma mudança aprovada. Para validar as especificações, execute `pnpm spec:check`.

A publicação seguirá a configuração proposta em [deploy demonstrativo](docs/deploy.md), após autorização.
