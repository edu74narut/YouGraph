# ADR 0001 — PostgreSQL e Prisma ORM

**Status** Aceito para a fundação.

O domínio precisa de chaves estrangeiras, unicidade em tabelas associativas e transações de contribuição. PostgreSQL suporta essas invariantes e consultas estruturadas da recuperação do assistente. O grafo é uma projeção consultável dos dados relacionais.

Adotamos Prisma ORM 7 com driver adapter PostgreSQL. O schema declarativo reduz repetição para os CRUDs e torna as relações navegáveis, com cliente TypeScript gerado. SQL de migrações é revisado e versionado. Para consultas do grafo com agregação mais complexa, use consultas parametrizadas limitadas pela política de acesso. O custo é gerar o cliente na compilação e manter schema, configuração e migrations coerentes. Fixamos CLI, cliente e adapter na mesma versão.

Drizzle com `node-postgres` favorece controle explícito de joins e aproxima consultas de SQL. A documentação consultada para a linha 1.0 indicava pré-lançamento. A linha estável é viável, mas exige mais composição manual para os CRUDs e a navegação de relações deste domínio. `pg` direto reduziria abstrações, com maior volume de mapeamento e validação interna. A disponibilidade offline de Prisma 7 nesta sessão favoreceu sua verificação. A decisão combina produtividade nas operações frequentes e escape parametrizado nas consultas especializadas.

A implantação deverá usar uma URL de execução com pool e uma URL direta de migrações quando o provedor as separar. Use `prisma migrate deploy` com a CLI 7 fixada. Execute migrações fora da inicialização HTTP.

[Prisma PostgreSQL](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql) · [Prisma Client 7](https://www.prisma.io/docs/orm/v7/prisma-client/setup-and-configuration/introduction) · [Drizzle PostgreSQL](https://orm.drizzle.team/docs/get-started/postgresql-new)
