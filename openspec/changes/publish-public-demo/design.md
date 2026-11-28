## Context

A demonstração reúne Vite, Express, Prisma/PostgreSQL e GroqCloud em um monorepo pnpm. O backend deve poder trocar de instância durante a sessão de um visitante.

## Decisions

- Dois projetos Vercel Hobby. Um rewrite de `/api` mantém o browser na origem Vite. A entrada Express da Vercel não abre portas nem serve assets. O servidor convencional reutiliza o bootstrap.
- Neon Free dedicado, com pool TLS para runtime e conexão direta para migrations. O seed inclui apenas o catálogo sintético.
- Sessões demo, alterações temporárias e último turno ficam no banco. Cookies usam tokens opacos, armazenados como hash. A autorização e a privacidade continuam no backend.
- Transações curtas bloqueiam uma linha de controle para coordenar cotas, concorrência, reservas de tokens e `Retry-After`. Permissões de execução expiram. Nenhuma transação permanece aberta durante chamadas à Groq.
