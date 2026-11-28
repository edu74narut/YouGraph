# Progresso F02.1 — 27/11/2026

## Implementado

- Cadastro de colaborador com validação Zod no backend, e-mail normalizado e único, confirmação, senha scrypt e perfil criado em transação. O papel de sessão é sempre `colaborador`; papéis não podem ser escolhidos pelo cliente.
- Sessões de conta com token aleatório, hash SHA-256 persistido, expiração de 30 dias e revogação no logout. O login e as três identidades demonstrativas continuam disponíveis.
- Exclusão da conta própria remove sessões, associações e perfil em transação.
- Perfil de conta inicia privado. O titular consulta seu próprio nó e pode compartilhar explicitamente o perfil. Diretório, participações, visão agregada de RH e contexto do assistente omitem pessoas não compartilhadas.
- Edição persistente de bio, soft skill com contexto, cargo (endpoint), experiência, certificação, competências existentes, compartilhamento e objetivo. Progresso de carreira e ofertas voluntárias de mentoria também persistem.
- Contribuições fazem upsert na relação pessoa-projeto. Competências e vínculos ficam disponíveis ao grafo após recarregar.
- Ferramentas determinísticas do assistente recebem o diretório autorizado e reconhecem competências, contribuição e oferta de mentoria dos novos registros. A integração Groq e o restante da F03 não foram iniciados nesta etapa.
- Seed permanece não destrutivo, usando `createMany(skipDuplicates)`.

## Verificações executadas

- `pnpm check`: passou. OpenSpec 12/12, Prisma schema válido, build, typecheck e testes Vitest 76 passaram, 1 teste PostgreSQL opcional foi ignorado por ausência de `AI_TEST_DATABASE_URL`.
- Testes HTTP de cadastro e persistência: passaram usando adaptador Prisma simulado. Verificam duplicidade, credenciais, papel, escopo próprio, privacidade, sessão recuperada em nova instância da aplicação, contribuições e recuperação determinística do assistente. Isso não comprova conexão PostgreSQL real.
- `pnpm --filter @yougraph/api db:migrate`: não aplicou migration. Prisma reportou `P1001` em `127.0.0.1:54329`.
- `docker compose ps`: não conseguiu acessar `/var/run/docker.sock` (permissão negada). O `pg_isready` local não recebeu resposta.
- Foi criada uma instância PostgreSQL temporária em `/tmp`, mas o ambiente bloqueou sockets TCP e Unix (`Operation not permitted`). Ela não ficou em execução. Nenhuma credencial foi exibida ou alterada.
- Navegador real/Playwright e banco da demonstração não foram usados nesta etapa.

## Pendências e retomada

**Importante:** aplicar a migration no banco local, testar login/cadastro, edição e recuperação após restart do backend, executar o seed novamente e conferir isolamento/assistente contra PostgreSQL real. A principal pendência decorre da restrição de sockets deste ambiente.

**Importante:** executar o fluxo visual de cadastro e edição no navegador. O typecheck/build passaram, mas esta interface não foi validada visualmente nesta rodada.

**F03 separada:** estabilizar a consulta real à Groq. A recuperação determinística sobre dados autorizados está preservada.

## Comandos de validação local

```sh
cd /home/efsr/Documentos/Projetos/YouShop/Repo
docker compose up -d --wait db
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Abra `http://127.0.0.1:5173`, crie uma conta, compartilhe o perfil para vê-lo por outra identidade e valide contribuições/objetivos. Para provar a persistência da sessão, encerre e reinicie a API sem reiniciar o banco. Execute `pnpm db:seed` novamente e confirme que a conta e as edições permanecem.

## Encerramento da F02

O responsável aprovou manualmente as funcionalidades profissionais e a identidade visual após os refinamentos F02.2 e F02.3. Os resultados acima registram a verificação automatizada da F02.1. A execução automatizada com PostgreSQL real e navegador permanece pendente.

A persistência usa a migration `20261128000100_accounts_persistence`. Os critérios de validação continuam nas mudanças OpenSpec `complete-professional-persistence` e `polish-professional-experience`.
