## 1. Entrega e verificação

- [ ] 1.1 Confirmar limites e obter autorização para publicação.
- [ ] 1.2 Executar build, migração e seed no ambiente de avaliação.
- [ ] 1.3 Rodar Playwright na URL pública e registrar acesso inicial e fluxos.

## 2. Preparação F04.1

- [x] Preparar dois projetos Vercel, bootstrap Node e rewrite com placeholder.
- [x] Versionar a migration aditiva e implementar sessões, turnos, cotas e limpeza no PostgreSQL.
- [x] Implementar origem explícita, cookies seguros e respostas sem cache.
- [x] Cobrir duas instâncias com armazenamento simulado e preparar suíte opt-in PostgreSQL.
- [ ] Executar a suíte opt-in Prisma em PostgreSQL acessível. O ambiente bloqueia sockets TCP e Unix. A migração SQL e as operações básicas foram conferidas com PostgreSQL 18.6 em modo single-user.
- [ ] Substituir o host do rewrite, migrar e semear Neon e homologar URL após autorização.
