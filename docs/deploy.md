# Publicação do YouGraph

F04.1 prepara dois projetos Vercel Hobby no mesmo repositório. O projeto web serve o Vite e encaminha `/api` ao projeto Express. O navegador usa o domínio web para recursos, API e cookies. O backend usa Neon Free e GroqCloud Free. A publicação depende de autorização.

## 1. Banco dedicado no Neon

1. No Neon Console, crie um projeto **Free** vazio. Escolha uma região próxima da função Vercel, por exemplo US East e `iad1` se disponíveis. Use o PostgreSQL oferecido pelo projeto. Não importe dados locais.
2. Em **Connect**, selecione a branch, o banco e o papel. Com pooling desligado, copie a URL **direta** para o terminal do operador. Com pooling ligado, copie a URL **pooled** para o painel da Vercel. O host pooled termina em `-pooler` antes do primeiro ponto. Preserve os parâmetros TLS (a API aceita `sslmode=require` ou `verify-full`).
3. Prefira um papel de runtime sem DDL. Ele precisa acessar as tabelas da aplicação, inclusive as de operação e sessões, com os privilégios de leitura e escrita utilizados pela API. Use o papel proprietário para migrations e seed.
4. Após autorização, na raiz do repositório, usando Node 22 e pnpm 12.23.0, confirme o host, o banco e a branch na tela do Neon. Carregue a URL direta sem gravá-la no histórico:

   ```bash
   pnpm install --frozen-lockfile
   read -rs -p 'URL direta do banco de avaliação: ' NEON_DIRECT_URL
   printf '\n'
   DIRECT_DATABASE_URL="${NEON_DIRECT_URL:?Defina a URL direta}" pnpm db:migrate
   DIRECT_DATABASE_URL="${NEON_DIRECT_URL:?Defina a URL direta}" pnpm --filter @yougraph/api exec prisma migrate status
   DATABASE_URL="${NEON_DIRECT_URL:?Defina a URL direta}" pnpm db:seed
   unset NEON_DIRECT_URL
   ```

`pnpm db:migrate` executa `prisma migrate deploy`. A migration de F04 acrescenta tabelas e a linha de controle. O seed existente cria apenas o catálogo sintético em transação, com `skipDuplicates`. Reexecutá-lo preserva edições e contas criadas no banco de avaliação. Rode migrations e seed uma vez por operação de publicação, em separado dos builds Vercel.

## 2. Dois projetos Vercel

No workspace pessoal **Hobby**, importe duas vezes o repositório, usando a mesma revisão aprovada. Em ambos, habilite **Include source files outside of the Root Directory** para o workspace e `packages/contracts`.

| Configuração | Backend | Frontend |
| --- | --- | --- |
| Root Directory | `apps/api` | `apps/web` |
| Framework Preset | Express | Vite |
| Node.js | 22.x | 22.x |
| Install Command | `npx --yes pnpm@12.23.0 install --frozen-lockfile` | Mesmo comando |
| Build Command | `npx --yes pnpm@12.23.0 --filter '@yougraph/api...' build` | `npx --yes pnpm@12.23.0 --filter '@yougraph/web...' build` |
| Output Directory | Padrão do Express | `dist` |
| Funções | Fluid Compute ligado, região próxima do Neon, 30 s | Sem funções |

Os arquivos `vercel.json` definem os comandos. O backend gera o Prisma Client, sobe os contratos do workspace e compila o bootstrap antes de empacotar `apps/api/app.js`. O frontend compila os contratos antes do Vite. O servidor local em `server.ts` continua servindo o build estático no modo produção convencional.

### Backend primeiro

1. Antes do primeiro deploy, defina os nomes dos dois projetos e o domínio HTTPS que será a origem pública do **frontend**. No painel do **backend**, em **Environment Variables → Production**, configure:

   | Variável | Valor |
   | --- | --- |
   | `DATABASE_URL` | URL pooled do Neon do papel de runtime |
   | `APP_ORIGIN` | Origem HTTPS exata do frontend, sem caminho nem barra final |
   | `AI_ENABLED` | `true` para Groq; `false` para demo |
   | `AI_PROVIDER` | `groq` |
   | `AI_MODEL` | `openai/gpt-oss-20b` |
   | `AI_API_KEY` | Chave de uma organização Groq Free, necessária quando `AI_ENABLED=true` |

   `DIRECT_DATABASE_URL` pertence ao ambiente de migração. Deixe as credenciais fora do frontend e de variáveis `VITE_*`. Não reutilize o banco e as credenciais de produção em Previews. Um Preview de teste precisa da sua própria origem autorizada. A entrada serverless não usa `HOST` nem `PORT`.

2. Autorize o deploy do backend. Confirme no log de build o Node 22 e a geração do Prisma. Abra `https://<domínio-real-do-backend>/api/health/live` e `/api/health/ready`. A primeira rota independe do banco. A segunda consulta Neon.

### Frontend depois

1. Em `apps/web/vercel.json`, substitua **somente** `replace-backend-host.invalid` pelo host real do backend, sem protocolo, porta ou caminho. O destino deve ter a forma `https://<host-real-do-backend>/api/:path*`. A extensão `.invalid` é um placeholder reservado e não deve ir para o deploy público. Confira que o domínio atribuído ao frontend coincide com `APP_ORIGIN`. Caso seja diferente, ajuste a variável e publique novamente o backend antes dos testes.
2. Publique o projeto web. Abra os dois health checks pelo domínio do frontend. Confirme que o navegador nunca precisa chamar o hostname do backend para autenticação. Rotas como `/#/universo` usam fragmentos e não precisam de fallback na Vercel.
3. Confirme `Set-Cookie` seguro no login e `Cache-Control: no-store` nas respostas autenticadas e erros. Mutações exigem `Origin` do frontend configurado. A proteção é a mesma mesmo se alguém acessar o endereço do backend diretamente. Alterações temporárias de uma demo não podem aparecer em outra.

## 3. Homologar o domínio público

- Janela anônima e dispositivo em rede externa: valide o primeiro acesso após cinco minutos sem tráfego. Abra a lista do grafo, navegue por perfis e grave uma contribuição demo.
- Em duas janelas isoladas: entre com o mesmo papel, edite bio e contribuição só na primeira, atualize as duas e confira a separação. Saia e valide que o cookie antigo deixou de servir. Uma sessão demo dura quatro horas. Teste colaborador, liderança e os agregados de RH.
- Cadastre apenas uma identidade sintética, confira persistência após uma atualização ou deploy, compartilhe e descompartilhe o perfil e valide a visibilidade por outra conta. Exclua a identidade de teste quando terminar.
- Execute um smoke da IA pelo domínio **web**, que deve ser o mesmo `APP_ORIGIN`:

  ```sh
  AI_SMOKE_URL="https://<host-real-do-frontend>" node scripts/ai-smoke.mjs
  AI_SMOKE_URL="https://<host-real-do-frontend>" node scripts/ai-smoke.mjs --real
  ```

- Confirme no navegador a identificação do modo, a continuidade entre perguntas, a visualização das evidências e a restauração do universo. Em caso de 429, aguarde `Retry-After`. O smoke pode ser dividido com `--real --part=1` e `--real --part=2`.

### Testes locais e banco de teste

`pnpm dev` continua usando Vite com proxy local e Express. Aplique a migration com `pnpm db:migrate` antes de testar neste modo. Para servir o build empacotado localmente com `NODE_ENV=production`, configure `APP_ORIGIN=http://127.0.0.1:3000` ou a origem de loopback efetivamente usada. O Compose e o Playwright já configuram as respectivas origens locais.

`pnpm check` roda a suíte padrão, incluindo um armazenamento simulado de teste. Para testar a concorrência SQL e o fluxo com dois clientes PostgreSQL, prepare uma **base exclusiva de teste**, migrada e semeada, e execute:

```sh
F04_TEST_DATABASE_URL="$URL_DO_BANCO_EXCLUSIVO_DE_TESTE" \
AI_TEST_DATABASE_URL="$URL_DO_BANCO_EXCLUSIVO_DE_TESTE" pnpm test
```

Os testes opt-in usam identidades sintéticas em uma base exclusiva de teste. A suíte F04 manipula também expirações e o estado global de espera no provedor; a suíte F03 testa recuperação e privacidade.

## 4. Diagnóstico e monitoramento

| Sinal | O que conferir |
| --- | --- |
| Build falha em contratos ou Prisma | Raízes corretas e arquivos externos habilitados. Verifique se o pnpm é 12.23.0 e o build executou `prisma generate`. |
| HTTP 404 em `/api` ou HTML no lugar de JSON | Preset Express, arquivo de entrada `app.js` e rewrite com `/api` dos dois lados. |
| HTTP 403 em login, gravação ou logout | Origem HTTPS pública exatamente igual a `APP_ORIGIN`. Confirme que o endereço que o navegador usa é o do frontend. |
| Readiness 503 ou timeout na primeira visita | Confirme URL pooled com TLS, migration, região e retomada do compute. O pool serverless tem duas conexões por instância, 5 s para conexão e 7 s para consulta. Não faça keep-alive artificial. |
| 429 ou erro de provedor | Verifique os metadados sanitizados nos logs e os painéis Groq/Vercel. O modo demo permanece explícito. O sistema conta cada chamada Groq, reserva orçamento antes de sair e reconcilia o consumo quando recebe métricas. Se o PostgreSQL não puder reservar, nenhuma chamada sai. |

Monitore CPU, invocações e transferência na Vercel, CU-horas, armazenamento e tráfego no Neon, e requisições/tokens no Groq Console. Mantenha os três planos gratuitos e os subdomínios fornecidos pelas plataformas. O Render Free com o `Dockerfile` existente continua sendo alternativa, sujeito à suspensão por inatividade. O estado compartilhado da F04 também protege contra reinícios nesse cenário.

[Vercel Express](https://vercel.com/docs/frameworks/backend/express) · [Monorepos](https://vercel.com/docs/monorepos) · [Rewrites](https://vercel.com/docs/routing/rewrites) · [Pooling Neon](https://neon.com/docs/connect/connection-pooling) · [Neon Free](https://neon.com/pricing) · [Groq Rate Limits](https://console.groq.com/docs/rate-limits)

## Atualização F04.3 no ambiente já publicado

Após homologar a revisão local, aplique as duas migrations **antes** de publicar a `master`, pois o backend compilado consulta as novas colunas. Use a conexão direta da branch de produção do Neon e o papel proprietário. As migrations são aditivas. O backfill atualiza somente a área responsável dos IDs do catálogo sintético. A carreira mantém objetivos e progresso legados. O seed pode ser omitido no banco já populado.

```bash
read -rs -p 'URL direta do Neon de produção: ' NEON_DIRECT_URL
printf '\n'
DIRECT_DATABASE_URL="${NEON_DIRECT_URL:?URL direta obrigatória}" pnpm db:migrate
DIRECT_DATABASE_URL="${NEON_DIRECT_URL:?URL direta obrigatória}" pnpm --filter @yougraph/api exec prisma migrate status
unset NEON_DIRECT_URL
git push origin master
```

A publicação reaproveita os dois projetos e suas variáveis. Confirme o backend em `/api/health/ready` pelo domínio web e valide login, uma contribuição entre áreas, o subgrafo do projeto, o histórico de carreira e a revogação da mentoria. Use apenas uma conta de teste autorizada. Se houver falha no deploy, a revisão anterior permanece compatível com as colunas adicionais.
