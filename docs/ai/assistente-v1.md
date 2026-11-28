# YouGraph AI v1

O assistente opera sobre o diretório autorizado da sessão. A implementação está em `apps/api/src/ai` e os contratos públicos em `packages/contracts/src/assistant.ts`. O [system prompt v2](../../apps/api/src/ai/prompt.ts) orienta a interpretação contextual, distingue contribuição e participação, recusa decisões de pessoal, exige evidências e trata textos recuperados como dados.

## Recuperação e contexto

1. `POST /api/demo/assistant` usa a sessão verificada pelo Express e lê uma projeção atualizada do catálogo Prisma/PostgreSQL. A sessão acrescenta somente suas próprias alterações demonstrativas.
2. A API valida o contexto da tela e confirma departamento, pessoa e projeto no diretório. O filtro é uma dica de navegação. O cliente pode fornecer o UUID do último turno da própria sessão. O servidor guarda no PostgreSQL somente o último turno por hash da sessão validada, com validade de 15 minutos. Referências à conversa anterior reexecutam a busca e verificam a visibilidade atual. A área atual resolve “aqui”, a pessoa ou projeto atual resolve referências da tela e o último turno ajuda a resolver “essa pessoa” e “essa competência”.
3. No modo real, Groq seleciona uma ferramenta local por function calling. A aplicação aceita uma chamada por turno e aplica um schema Zod específico para os argumentos. As ferramentas operam sobre índices e relações profissionais explícitas. Nenhuma consulta arbitrária é enviada ao PostgreSQL.
4. A segunda chamada recebe a pergunta e até oito citações com rótulos limitados, tipos, competências, áreas e contagem de vínculos. Textos de contribuição, certificação, trajetória, objetivos e dados de perfis privados do titular são tratados localmente. O modelo recebe apenas o contexto autorizado e minimizado. A pergunta digitada pelo usuário segue para o provedor quando a consulta requer Groq. A saída estruturada escolhe as citações e um enquadramento. O backend rejeita IDs fora do resultado autorizado e gera o texto de abertura, as evidências de cada afirmação e os comandos visuais. As listas de pessoas e projetos vêm exclusivamente das relações verificadas.
5. No modo demo, regras determinísticas escolhem as mesmas ferramentas. A interface identifica os dois modos. Em indisponibilidade, o usuário pode solicitar explicitamente uma nova consulta demo. O turno que só reabre evidências anteriores reutiliza a recuperação original.

| Ferramenta | Evidência retornada |
| --- | --- |
| `findPeople` | Nome, cargo, competências registradas ou participação que satisfaz a busca. A participação e a competência podem representar registros independentes. |
| `findCollaboration` | Até quatro projetos comuns, com um participante verificado por área solicitada em cada projeto. |
| `getTrajectory` | Registro de trajetória, certificado, competências e até cinco contribuições vinculadas. Busca ambígua devolve as pessoas correspondentes. |
| `findMentorship` | Ofertas voluntárias no tema registrado em cada oferta. |
| `findProjects` | Projetos por título, tecnologia, participante, área ou palavra-chave de contribuição. |
| `findDevelopment` | Competências do objetivo do titular ou termo explícito, perfis, projetos relacionados e ofertas voluntárias. Minha carreira aciona recuperação local identificada como consulta sem LLM. |
| `findKnowledge` | Departamentos, contagem de pessoas e termos registrados. Para análise de dados, evidencia competências relacionadas do catálogo, com nomes explícitos. |

O DTO exclui contas, e-mails de login, sessões, PDI privado e avaliações. A resposta v1 contém `mode`, `status`, `answer`, `turn`, `evidence`, `highlights`, `graphActions` e `suggestedQuestions`. As ações permitidas são explorar o subgrafo e restaurar o universo. Há links diretos para perfis e projetos e os nós do subgrafo conservam a seleção e a prévia do Canvas. O painel mantém três respostas recentes na memória da página. Não há streaming. Cancelar interrompe a espera HTTP e sinaliza o fetch do provedor. Consultas Prisma já iniciadas seguem o prazo do driver.

## Limites e segurança

| Limite | Valor |
| --- | --- |
| Pergunta e corpo | 1.000 caracteres e 8 KB |
| Resultados | Até 12 evidências por consulta e até 8 no contexto do segundo pedido |
| Provedor | Até dois pedidos e uma ferramenta por turno, 650 tokens de saída por pedido |
| Prazo | 15 s para o assistente, 17 s para o cliente com cancelamento |
| Sessão | Cinco consultas por minuto e uma em execução, também por conta persistente |
| Global | Três consultas simultâneas, 16 chamadas ao provedor/min e 160 em 24 h |
| Tokens reportados | Reserva de 6.500 tokens/min e 180.000 em 24 h, reconciliada com o uso reportado pela Groq. Sem medição confiável, a reserva continua contando. |

Cotas, concorrência e último turno são compartilhados pelo PostgreSQL entre instâncias. O processo respeita o Retry-After da Groq após 429 (60 s se ausente), mantém o modo demo acessível dentro dos limites compartilhados e não repete requisições automaticamente. Reiniciar o servidor não reinicia a cota. Para publicação, confirme a franquia efetiva da organização no provedor. Os logs do assistente contêm duração, provedor, modelo, contagem de ferramentas, requisições ao modelo, tokens de entrada e saída quando reportados, situação, etapa e status HTTP do provedor em falhas. A resposta diferencia autenticação, configuração, cota, tokens, validação, timeout, indisponibilidade e falhas de acesso ao diretório. Perguntas, credenciais, evidências e payloads do provedor ficam fora dos logs. Observe a política do [ADR do provedor](../adr/0003-provedor-assistente.md).

## Execução e avaliações

Configure no `.env` lido pelo backend. O padrão sem chave é demo. A chave Groq é fornecida somente pelo responsável pelo projeto.

```dotenv
AI_ENABLED=true
AI_PROVIDER=groq
AI_MODEL=openai/gpt-oss-20b
AI_API_KEY=
```

Para conferir a chave e o modelo sem depender do banco, na raiz do repositório:

```sh
node --env-file=.env scripts/ai-smoke.mjs --probe
```

Com PostgreSQL local ativo, rode `pnpm db:migrate`, `pnpm db:seed` e `pnpm dev`. Em outro terminal:

```sh
node scripts/ai-smoke.mjs --real
```

O smoke compara evidências e vínculos com o diretório entregue pelo backend e registra latência e ações do contrato. Use os logs da API para as métricas do modelo. Em caso de cota por minuto, rode `--real --part=1` e `--real --part=2` em janelas separadas conforme o `Retry-After`. Sem `--real`, o script valida React/checkout em modo demo. Para incluir a competência de uma conta de teste, cadastre uma conta sintética, adicione uma competência do catálogo, compartilhe o perfil e informe `AI_SMOKE_PERSON` (ID da conta no diretório) e `AI_SMOKE_SKILL` (nome exato da competência) ao executar o smoke. Confirme também que a conta desaparece de um diretório de outra sessão ao voltar a privado.

O teste nativo usa uma base de **teste** migrada e semeada. Execute `AI_TEST_DATABASE_URL=<url-do-banco-de-teste> pnpm test`. Ele cria e limpa um projeto e uma participação transitórios.

Para preparar a hospedagem, configure `AI_*` e `DATABASE_URL` como segredos do runtime e verifique saída HTTPS para Groq, PostgreSQL migrado, readiness e as cotas da organização Groq. O PostgreSQL coordena as cotas entre as réplicas. Consulte o [guia de publicação](../deploy.md).

### Aprovação da F03

O responsável aprovou manualmente a integração real da Groq após substituir a chave de API por uma válida. Os resultados por pergunta e as métricas da consulta real não foram registrados. Os testes com transporte simulado validam o protocolo e as políticas da aplicação. A avaliação extensiva do LLM fica para a F05. A validação automatizada em PostgreSQL real e navegador continua pendente.

### Resultado da F03 no ambiente automatizado

O processo Node leu as configurações de Groq e PostgreSQL sem imprimir segredos. A consulta mínima à Groq falhou durante resolução DNS com `EAI_AGAIN`. O smoke `--real` falhou em `127.0.0.1:3000` com `EPERM`. O `pg_isready` no PostgreSQL local não encontrou resposta. Autenticação Groq, métricas do modelo real, o fluxo Prisma conectado ao banco local e as ações visuais no navegador aguardam homologação. A causa do 503 histórico não pôde ser recuperada da resposta genérica.

### Verificações anteriores

As avaliações em `apps/api/test/assistant.test.ts` incluem mais de 25 cenários de recuperação e validação, com ferramenta local e IDs esperados. A integração simulada valida o formato dos pedidos Groq, consumo reportado, argumentos inesperados, saída inventada, continuidade, ausência de dados e prompt injection. As rotas Express em `apps/api/test/app.test.ts` cobrem sessão, contribuições isoladas, cotas e falha do provedor. A suíte do grafo confirma que pessoas de áreas distintas podem compartilhar a mesma projeção com as relações autorizadas.

Em PostgreSQL embutido, o fluxo Prisma/Express confirmou React/checkout, leitura de uma contribuição recém-persistida, oito vínculos de colaboração entre Tecnologia e Produto e continuidade do turno. As quatro chamadas demo medidas duraram 24–66 ms nesse ambiente. Naquela execução a chave Groq não estava disponível. O socket Docker local e o navegador ficaram indisponíveis. O teste de escrita usa registros transitórios e a sessão usa as identidades demonstrativas.

O PostgreSQL nativo em modo single-user confirmou a recuperação de uma nova contribuição a partir de uma exportação real da base com 150 pessoas e 400 participações. O teste Prisma com conexão TCP foi bloqueado por EPERM neste ambiente. A execução final de pnpm check aprovou OpenSpec, validação Prisma, build, typecheck e 73 testes. O teste com URL nativa é opt-in. O Impeccable carregou o contexto e fez a análise estática do painel. O Brave falhou antes de renderizar e o Playwright estava ausente.
