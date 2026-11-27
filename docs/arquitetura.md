# Arquitetura

## Monorepo

`apps/web` contém a SPA React em Vite. `apps/api` expõe REST JSON em Express 5 e serve o build web em produção. `packages/contracts` fornece schemas Zod e tipos TypeScript para as duas aplicações. PostgreSQL é o armazenamento. pnpm Workspaces resolve dependências locais e fixa a árvore no lockfile. A organização mantém um único serviço público e separa módulos por caso de uso.

Em desenvolvimento, Vite encaminha `/api` ao Express. Em produção, a UI e a API compartilham a origem. O roteador da SPA será React Router. TanStack Query gerenciará cache servidor, cancelamento, erros e invalidação por recurso. Motion cuidará de transições e Lucide dos ícones. Tailwind fornecerá tokens e utilitários. Componentes shadcn/ui serão incorporados quando oferecerem comportamento acessível que compense a dependência.

A fundação expõe `GET /api/health/live` para o processo e `GET /api/health/ready` para PostgreSQL, com indisponibilidade em 503. Em produção, rotas de página do cliente podem servir `index.html`. Rotas desconhecidas da API recebem 404 JSON. O bootstrap da UI apenas consome o estado da API.

## Dados

| Núcleo | Relações e invariantes |
| --- | --- |
| Diretório | Department 1→N Person. Account 1→1 Person e Session N→1 Account. IDs estáveis em URLs e respostas. |
| Catálogo | Project N↔N Person via ProjectMember com unicidade do par. Contribution referencia a participação, guarda autoria e período. ProjectSkill associa tecnologias. |
| Competências | Skill distingue técnica e comportamental. PersonSkill guarda origem e contexto. ContributionSkill associa evidência ao uso. Soft skills compartilhadas requerem fonte, contexto e data. |
| Carreira | Goal e ações com progresso por dono. Objetivo privado por padrão e publicação explícita do resumo. MentorshipOffer voluntária e revogável, vinculada a competências. |
| Confidencialidade | PrivateReview com concessões explícitas. Use DTOs de leitura distintos. Emails de login, sessões e avaliações ficam fora dos índices, grafo e assistente. |

FKs, unicidade e índices nas relações sustentam o grafo. Derive arestas não direcionadas pela coautoria de projeto e evidência de competência registrada. A API retorna arestas deduplicadas com IDs dos registros que as explicam. A mesma transação persiste contribuição, participação e competência vinculada. Invalide consultas após confirmação. Seed com IDs e PRNG determinísticos, rodado explicitamente em base demonstrativa dedicada.

## Autorização proposta

| Papel | Acesso previsto |
| --- | --- |
| Colaborador | Diretório profissional compartilhável, edição do próprio perfil e PDI, contribuição de própria autoria |
| Liderança | Acesso de colaborador e gestão dos projetos sob sua responsabilidade |
| RH | Acesso de colaborador e visão organizacional agregada |
| Administração | Gestão de contas, papéis e operação |

Uma avaliação privada possui escopo explícito por recurso, inclusive para RH e administração. Verifique sessão, papel e objeto a cada operação. Sessões opacas com cookie HttpOnly, SameSite=Lax, Secure sob HTTPS e revogação ao sair. Preveja verificação de origem para mutações e limites de requisição. Demo pública deverá isolar alterações por sessão de demonstração ou oferecer reposição controlada antes de liberar edição pública. Contas de demonstração nunca recebem administração.

## Grafo e IA

Home com Canvas decorativo mais controles HTML. No departamento, React Force Graph 2D simula física e desenha nós e relações num Canvas. Câmera e animação de entrada têm responsáveis distintos. O estado compartilhado permanece pequeno e atualizações por quadro vivem fora do React. Orçamento inicial em desktop de referência, 150 pessoas e 600 arestas com p95 do frame até 20 ms durante 10 s de navegação após estabilização. Em mobile, meça a mesma cena com meta de p95 até 33 ms em hardware documentado. Essas metas são critérios de aceite da mudança do grafo.

Recuperação GraphRAG sobre consultas estruturadas PostgreSQL e expansão limitada de relações. O serviço aplica política de acesso antes da seleção de evidências. Provedores LLM implementam a mesma interface e devolvem resposta estruturada. O backend deriva destaques dos IDs já autorizados. Veja o [contrato do assistente](ai/assistente-v1.md).

## Referências técnicas

- [React](https://react.dev/learn) · [Vite 8](https://v8.vite.dev/config/shared-options) · [Tailwind no Vite](https://tailwindcss.com/docs/installation/using-vite) · [shadcn/ui](https://ui.shadcn.com/docs/installation/vite)
- [React Router](https://reactrouter.com/start/declarative/installation) · [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/installation) · [Motion](https://motion.dev/docs/react-installation) · [Lucide React](https://lucide.dev/guide/react) · [React Force Graph](https://github.com/vasturiano/react-force-graph)
- [Express 5](https://expressjs.com/en/5x/api/) · [Zod 4](https://zod.dev/) · [Docker Compose](https://docs.docker.com/compose/) · [Vitest](https://vitest.dev/guide/) · [Playwright](https://playwright.dev/docs/intro)
