# YouGraph

Universo de conhecimento corporativo para o Desafio de Inovação YouShop 2027. Demonstração com dados exclusivamente fictícios e prazo em 29 de novembro de 2026, à noite. O YouGraph reúne entrada demonstrativa e contas persistentes, universo em Canvas, perfis, projetos, competências, carreira, visão de RH e um assistente que apresenta evidências do diretório sintético. Consulte o [roadmap](docs/roadmap.md).

## Executar localmente

Requer Node 22.12+, pnpm 12.23.0 e Docker Compose. Para instalar o gerenciador, use `npm install --global pnpm@12.23.0`.

```sh
test -e .env || cp .env.example .env
pnpm install --frozen-lockfile
docker compose up -d --wait db
pnpm demo:dev
```

`pnpm demo:dev` aplica migrations pendentes, executa o seed idempotente e só então inicia os servidores. Para uma base já preparada, use `pnpm dev`. Abra `http://127.0.0.1:5173`. A API usa `http://127.0.0.1:3000`. O banco local usa a porta 54329. Os valores da amostra são para uso local. Na implantação, configure `DATABASE_URL` e, se houver endpoint separado, `DIRECT_DATABASE_URL` para migração. Os endpoints de saúde ficam em `/api/health/live` e `/api/health/ready`.

Para servir frontend e API no mesmo processo, use `docker compose up -d --build app` após a migração e o seed e abra `http://127.0.0.1:3000`. Encerre um processo dev que esteja nessa porta.

O [relatório do F01](docs/f01.md) reúne os arquivos, verificações e pendências da entrega.

## Explorar a demonstração

Escolha uma identidade, clique em **Explorar universo** e entre em Tecnologia. A opção **Lista** também permite selecionar departamentos ou pessoas pelo teclado. Busque Mariana Alves, abra o perfil e consulte um dos projetos. No assistente, experimente “Quem tem React e participou do checkout?”. A opção RH habilita a visão organizacional.

O catálogo vem do PostgreSQL. As alterações demonstrativas de perfil, progresso e contribuições são privadas para a sessão e expiram em quatro horas ou no logout. O modo demonstrativo do assistente usa recuperação determinística sobre o diretório autorizado.

### Contas demonstrativas e cadastro

Pelo link **Sua conta não está aqui? Entre com outra conta.**, use uma das identidades públicas da demonstração. A senha fictícia das três é `Universo2027!`.

| Papel | E-mail |
| --- | --- |
| Colaborador | `mariana.alves@yougraph.example` |
| Liderança | `lucas.lima@yougraph.example` |
| RH | `mariana.lima@yougraph.example` |

Além das três identidades demonstrativas, o formulário permite entrar com e-mail e senha ou criar uma conta de colaborador. Contas próprias e perfis são persistidos no PostgreSQL; perfis começam privados e ficam visíveis ao titular. O compartilhamento permite que outras pessoas autorizadas os encontrem. Sessões próprias duram 30 dias e podem ser revogadas no logout. As mudanças feitas pelas identidades demonstrativas continuam temporárias e isoladas por sessão no PostgreSQL.

Se o diretório falhar durante uma reinicialização, use **Tentar novamente** depois que a API voltar. A migration de persistência precisa estar aplicada antes de usar cadastro e sessões persistentes.

### Impeccable no Codex

Execute na raiz do repositório:

```sh
pnpm design:install
```

O comando fixa a versão 4.11.1 do instalador oficial, seleciona Codex e instala somente neste projeto. Recarregue o Codex e use `$impeccable critique` ou `$impeccable audit` com a tela em questão. O contexto está em [PRODUCT.md](PRODUCT.md) e [DESIGN.md](DESIGN.md). [Instalação oficial](https://impeccable.style/tutorials/getting-started/).

## YouGraph AI

O assistente consulta o catálogo PostgreSQL em modo demonstrativo por padrão. Para ligar a integração Groq, configure `AI_ENABLED=true`, `AI_PROVIDER=groq`, `AI_MODEL=openai/gpt-oss-20b` e a chave `AI_API_KEY` no `.env` do backend. Depois de iniciar a API, execute `node scripts/ai-smoke.mjs --real`. O contrato e as avaliações estão na [documentação da IA](docs/ai/assistente-v1.md).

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
- [evaluation/](evaluation/) reúne o dataset, os scripts reprodutíveis e os relatórios da F05.
- `docs/` contém [requisitos](docs/requisitos.md), [arquitetura](docs/arquitetura.md), [decisões](docs/adr/), [deploy](docs/deploy.md), [contrato de IA](docs/ai/assistente-v1.md) e a [referência](docs/reference/yougraph-v2.6.html). [DESIGN.md](DESIGN.md) orienta a reconstrução.
- `openspec/changes/` contém as entregas. `.agents/skills/` contém seis skills oficiais do OpenSpec e sete especializadas.

O OpenSpec 1.9.0 foi configurado para Codex com `pnpm exec openspec init --tools codex --profile core --no-animation`. Use `$openspec-propose` para uma mudança nova e `$openspec-apply-change` para executar uma mudança aprovada. Para validar as especificações, execute `pnpm spec:check`.

A publicação seguirá a configuração proposta em [deploy demonstrativo](docs/deploy.md), após autorização.
