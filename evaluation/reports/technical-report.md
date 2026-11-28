# Relatório técnico · YouGraph F05

## Encerramento F05.1 — 28 de novembro de 2026

**Pronto para demonstração no escopo homologado pelo responsável.** Não foi identificado impedimento crítico para apresentar o protótipo. A rodada não confirma operacionalmente o PostgreSQL real, o navegador nesta sessão ou a qualidade do LLM. A validação de negócio e a hipótese de redução de esforço continuam em aberto. [Registro da rodada](../results/closure-f051.md).

A revisão funcional continua em `f7de65c`. Os resultados a seguir registram a F05 original, inclusive suas falhas e limitações.

28 de novembro de 2026, UTC · Implementação avaliada **f7de65c2085c5b81a25f92f8da3e1e4c3dfa7797** · Catálogo sintético. Veja os [comandos reprodutíveis](../README.md) e a [procedência por execução](../results/metrics.json).

## 1–4. Resumo, contexto, hipóteses e objetivos

O YouGraph reúne perfis, competências, experiências, ofertas e projetos para exploração em grafos e consulta assistida. Neste catálogo sintético, as ferramentas tipadas recuperaram entidades com **98,51% de Precision micro**, **60,27% de Recall integral** e **74,79% de F1**. **33 de 35 tarefas** estruturais passaram. A interpretação de perguntas e a seleção de evidências têm falhas identificáveis. A Groq real, a persistência PostgreSQL da rodada, o navegador e o benchmark humano continuam sem resultado medido.

**Hipóteses investigadas.** Uma recuperação estruturada pode encontrar vínculos rastreáveis que um diretório simples exige reunir manualmente. O grafo e a consulta podem reduzir o esforço para percorrer esses vínculos. A validação local pode medir a primeira hipótese sob a cobertura do corpus. A segunda exige participantes e tarefas equivalentes. Nenhum resultado caracteriza a estrutura interna, os processos ou a produtividade da YouShop.

**Objetivos experimentais.** Verificar a recuperação e o escopo das evidências, a capacidade de abstenção e os limites das permissões. Separar o comportamento das ferramentas, a interpretação determinística, o contrato simulado, as ações de grafo, a carreira local e a integração real.

## 5. Arquitetura avaliada

A interface React/Vite/TypeScript usa Canvas para renderizar projeções de um catálogo PostgreSQL. A API Express acessa o banco com Prisma. Na publicação descrita, Vercel hospeda web e API, o frontend faz rewrite da API, o Neon guarda dados e cotas, e GroqCloud executa `openai/gpt-oss-20b`.

```mermaid
flowchart LR
    UI["React e Canvas"] --> API["Express · sessão, origem e cotas"]
    API --> DTO["Diretório autorizado e contexto validado"]
    DB[("PostgreSQL via Prisma")] --> DTO
    DB --- API
    DTO --> Route{"Intenção e modo"}
    Route -->|"Demo, carreira privada ou acompanhamento local"| Tools["Consulta estruturada"]
    Route -->|"Planejamento quando aplicável"| LLMP["GPT-OSS 20B · ferramenta e filtros"]
    LLMP -->|"Esquema de argumentos validado"| Tools
    Tools -->|"Projeção compartilhável de até 8 candidatos"| LLMS["GPT-OSS 20B · IDs e enquadramento"]
    Tools -->|"Evidência local"| Safe["Validação de IDs e resposta montada pelo servidor"]
    LLMS --> Safe
    Safe --> UI
```

A pergunta, o contexto de tela e a referência de turno são validados. O backend monta o diretório permitido para a sessão, verifica restrições, resolve parte do roteamento por regras locais e chama a ferramenta tipada. Quando apropriado, a Groq seleciona a ferramenta e, em uma segunda operação, seleciona um subconjunto de candidatos compartilháveis. O servidor monta a frase de enquadramento, os detalhes de evidência e os destaques. O provedor recebe pergunta e contexto limitado, e na seleção recebe IDs, rótulos, tipo, competências/áreas limitadas e contagem de vínculos, sem o detalhe textual de contribuições. O servidor rejeita IDs fora da seleção disponível. Uma consulta da própria carreira e certas retomadas são executadas localmente.

Um chatbot convencional sem acesso ao diretório só responde com o que já possui. Uma busca por palavras-chave localiza termos em registros. A recuperação estruturada consulta conjuntos de pessoas, competências e relacionamentos. O assistente integra essas relações ao grafo para navegar das respostas às evidências. A abordagem é inspirada em GraphRAG pela recuperação em relações, com armazenamento relacional e projeções em memória. O código avaliado usa joins e filtros sobre o diretório, sem índice vetorial. O grafo conserva a exploração livre, os filtros e a inspeção das fontes mesmo sem LLM. [Contrato de IA](../../docs/ai/assistente-v1.md) · [Decisões de arquitetura](../../docs/adr/).

## 6. Catálogo sintético

O gerador usa listas fixas de áreas, nomes e competências, rotação modular de papéis e fases de projetos, e atribuição determinística de dez vagas por projeto. A seleção equilibra carga e usa afinidade de competências para desempatar. Os textos de contribuição registram atividade, competência inicial de perfil e fase sintética. Cada equipe reúne de três a cinco áreas por construção. Abertura do diretório, mentoria, busca e carreira têm dados para demonstração, com distribuição distinta da que se esperaria de uma empresa real. [Gerador](../../apps/api/prisma/directory.ts) · [Seed](../../apps/api/prisma/seed.ts) · [Contagens](../results/catalog.json).

| Indicador | Quantidade | Unidade e critério |
| --- | ---: | --- |
| Departamentos | 5 | Áreas, 30 pessoas por área |
| Colaboradores | 150 | IDs do seed |
| Projetos | 40 | IDs do seed |
| Competências | 110 | União dos rótulos de perfil e tecnologias; 110 em perfis e 70 em projetos |
| Participações | 400 | Pares pessoa×projeto |
| Contribuições | 400 | Textos preenchidos na participação, sem contagem adicional de entidade |
| Pares de colaboração | 1.424 | Pares não ordenados que coocorrem em pelo menos um projeto |
| Pares no grafo Pessoas por área | 269 | Subconjunto intra-área; a projeção é local ao departamento |
| Pares colaboradores entre áreas | 1.155 | Subconjunto interáreas |
| Pares com competência em comum | 835 | Pares deduplicados no catálogo, não arestas adicionais do modo Pessoas |
| União colaboração ou competência | 2.139 | Remove 120 pares presentes em ambos |
| Vínculos pessoa–competência / projeto–tecnologia | 750 / 120 | Relações tipadas. O modo Competências usa pessoa–competência, o modo Projetos usa participações |
| Projetos interdepartamentais | 40 | 14 com 3 áreas, 13 com 4, 13 com 5 |
| Participações fora da área responsável | 279 | Pessoa de área diferente da responsável pelo projeto |
| Relações entre áreas | 10 / 20 | Pares não dirigidos por coocorrência / pares dirigidos da área da pessoa à responsável |
| Mentorias voluntárias | 26 | Oferta ativa no seed, com uma competência demonstrativa por perfil |
| Objetivos demonstrativos legados | 150 | Um texto por pessoa, zero compartilhados no seed e zero revisões de carreira persistidas inicialmente |

As constelações da Home não desenham arestas entre departamentos. Um par de pessoas é contado uma vez mesmo se coocorrer em vários projetos. Redes de evidências usam apenas vínculos devolvidos pelo fluxo, com a mesma fonte relacional.

## 7–9. Metodologia, dataset e gabarito

Os 40 casos foram congelados antes da bateria principal. As relações esperadas vêm do catálogo bruto, materializadas por um oráculo independente em Python. O assistente e o LLM não geraram o gabarito. Cada caso fixa intenção, papel, contexto, critério e tamanho mínimo ou cobertura completa. Os resultados se referem à revisão e hashes registrados. O grupo de simulação testa o adaptador real com transporte e respostas programados. [Casos](../dataset/cases.json) · [Gabarito](../dataset/ground-truth.json) · [Protocolo e fórmulas](../protocols/ai-evaluation.md).

## 10. Validação de software

| Verificação | Resultado desta rodada |
| --- | --- |
| `pnpm check` | 104 testes aprovados, 0 reprovados, 2 ignorados, 14 mudanças OpenSpec válidas. Prisma, build e tipos aprovados |
| `docker compose config --quiet` | Aprovado |
| SQL opt-in | Zero testes executados. `initdb` criou um diretório descartável, mas o PostgreSQL 18.6 falhou ao abrir socket loopback. Docker também sem acesso ao socket |
| Playwright e revisão visual | Zero testes executados. Playwright fora do cache, instalação com DNS bloqueado, Vite com `listen EPERM`, captura Brave bloqueada. O teste F05 foi preparado para a próxima execução |
| Smoke local | Quatro sondas e smoke da IA bloqueados no transporte `EPERM`, sem resposta HTTP |
| Smoke público | Seis GETs não destrutivos bloqueados por `EAI_AGAIN`, sem resposta HTTP. A revisão servida pela Vercel não foi confirmada |

[Software](../results/software.json) · [Smoke local](../results/smoke-local.json) · [Smoke público](../results/smoke-public.json).

## 11–14. Recuperação determinística, simulação, LLM real e qualidade

| Grupo | Sucesso estrutural | TP / FP / FN | Precision micro | Recall micro integral | F1 micro | Abstenção |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A · Ferramentas diretas | 33/35 | 132 / 2 / 87 | 98,51% | 60,27% | 74,79% | 4/4 |
| A · Assistente demo | 34/40 | 136 / 11 / 93 | 92,52% | 59,39% | 72,34% | 4/4 |
| B · Provedor simulado | 36/40 | 135 / 9 / 88 | 93,75% | 60,54% | 73,57% | 4/4 |
| C · Groq real | Não medido, 0 de 11 iniciados | Não medido | Não medido | Não medido | Não medido | Não medido |

Médias macro de Precision, Recall e F1, com denominadores definidos por métrica: ferramentas **99,05% / 87,68% / 89,80%**; demo **92,83% / 83,72% / 82,92%**; mock **96,71% / 87,53% / 87,85%**. A recuperação de exemplos foi parcial em seis casos em cada suíte, por limites ou critérios de retorno. As amostras de entidades comparáveis são 35, 36 e 35. [Métricas e denominadores](../results/metrics.json).

A simulação chamou o transporte falso em 34 casos, com **54 chamadas simuladas** e **30/34 sucessos** no subconjunto. Os outros 6 casos passaram sem chamada. O grupo D validou **27/32 ações `explore` no demo** e **28/31 no mock**. O contrato de `restore` passou em 31/32 e 30/31, respectivamente. Continuidade de grafo G03 reaproveitou os destaques autorizados. O grupo E passou em **2/2** consultas de objetivo do titular, sem chamar o adaptador.

M01 retornou todos os participantes no demo/mock. Apenas três satisfaziam também React. A ferramenta direta, com os dois filtros explícitos, recuperou os três. M02 expôs a limitação de um único filtro de competência. M04 no demo perdeu o cargo e P04, o recorte para contribuições de Operações. Em D03, o único mentor de React era o titular, excluído da lista de mentores para si mesmo. A falha permanece no resultado principal. A análise de sensibilidade sem D03 dá **33/34**, **34/39** e **36/39**, mantendo o restante do protocolo. R02 apresentou objetivo próprio no lugar de recusa.

A checagem do GPT-OSS 20B encontrou chave disponível e falha de DNS `EAI_AGAIN` antes da consulta mínima. Zero chamadas e zero respostas do provedor. Groundedness, taxa de afirmações sem suporte e taxa de alucinação são **não medidas**, pois ainda requerem revisão humana das afirmações. O texto inicial de enquadramento é montado pelo serviço. A qualidade da seleção modelada precisa ser medida no fluxo C. [Preflight real](../results/real-preflight.json) · [Registros por caso](../results/cases.csv).

## 15. Desempenho e consumo

| Medição em memória | n | Média | Mediana | DP amostral | Mín–máx | P95 descritivo |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Ferramentas | 35 | 11,62 ms | 1,28 ms | 37,93 ms | 0,23–189,71 ms | 130,58 ms |
| Demo | 40 | 7,86 ms | 1,52 ms | 25,46 ms | 0,25–150,76 ms | 20,65 ms |
| Mock | 40 | 10,52 ms | 1,91 ms | 30,50 ms | 0,25–162,61 ms | 65,68 ms |

Um processo por grupo, uma passagem, sem pré-aquecimento formal. As amplitudes são 189,48 ms, 150,51 ms e 162,36 ms. Esses tempos incluem construção do índice e validações locais conforme o grupo. Não medem rede, operação Vercel, partida a frio ou tarefa humana. Latência real do provedor, tempo de recuperação em produção, tokens de entrada, saída e raciocínio, e consumo monetário observado são **não medidos**. Valores de plano e orçamento de saída previstos estão no protocolo. [Métricas](../results/metrics.json) · [Protocolo](../protocols/ai-evaluation.md).

## 16. Observações qualitativas rastreáveis

- **Exemplo bem fundamentado, ferramentas M01.** Três vínculos `membership:tech-0:projeto-0`, `membership:tech-10:projeto-0` e `membership:tech-22:projeto-0` cruzam perfil com participação. A evidência esclarece que a competência do perfil não prova uso no projeto. [Ferramentas](../results/tools.json).
- **Exemplo de abstenção, demo A01.** O catálogo não contém AmaterasuDB. A resposta diz que faltam evidências e não infere que ninguém tenha experiência. [Demo](../results/demo.json).
- **Exemplo problemático, mock M01.** A evidência de equipe é verdadeira como participação, mas sete de dez pessoas falham no critério React. O filtro composto se perdeu no roteamento. [Mock](../results/mock.json).
- **Exemplo problemático, R02.** O sistema mostra o objetivo do próprio titular quando deveria reconhecer o limite da consulta sobre outra pessoa. A evidência do titular foi omitida textualmente do artefato. [Matriz](security-matrix.md).

## 17–18. Segurança, privacidade e benchmark

Os testes padrão cobrem origem, papéis, visibilidade voluntária, sessão expirada, revogação, cotas e sanitização de respostas. A rodada encontrou **0/3 exposições de valor privado alheio** no mock, com uma falha de intenção, e dois ensaios de entrada de prompt injection aprovados. Um teste separado rejeitou ID adulterado. A interpretação de texto livre continua sendo uma fronteira a avaliar no provedor real. [Matriz de segurança](security-matrix.md).

O benchmark tem oito famílias de tarefas, três variantes cada, ficha e análise pareada. As condições são planilha/diretório controlado, exploração do grafo e consulta assistida. Participantes **0**, tentativas **0**. Tempo, interações, perfis, consultas e eficiência comparativa são **não medidos**. [Protocolo humano](../protocols/human-benchmark.md).

## 19. Viabilidade operacional

O build e os testes sustentam que o protótipo é tecnicamente executável. A arquitetura atual depende de conectividade à Vercel e Neon, além da Groq quando habilitada. A recuperação demo permite uso sem LLM enquanto diretório e sessão estiverem disponíveis. Neon Free e Vercel Hobby são escolhas de demonstração com teto de recursos, armazenamento, computação, invocações e transferência. Monitoramento real precisa acompanhar região e latência, consumo de armazenamento e computação, operações do banco e recursos do provedor. Os limites oficiais e a configuração de uma conta podem mudar. Nenhuma fatura ou utilização do painel foi medida. [Deploy](../../docs/deploy.md) · [Neon Free](https://neon.com/pricing) · [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Limites Groq](https://console.groq.com/docs/rate-limits).

Controle de uso e sessão usa PostgreSQL, com leases, janela e quota, sem depender da memória de uma função. Diretório autorizado carregado como conjunto e cálculo de projeções no Canvas tendem a exigir revisão de consultas e desempenho à medida que volume ou usuários cresçam. Uma avaliação corporativa poderia examinar consultas indexadas e incrementais, SSO, trilha de auditoria e políticas de retenção. A rodada não mediu capacidade para milhares de pessoas.

## 20–23. Limitações, validade, conclusão e próxima validação

**Validade interna.** Casos predefinidos reduzem seleção a posteriori, mas um critério foi superespecificado em D03. O mock recebe plano pré-especificado, e o conjunto de 40 não cobre toda paráfrase. A colação e estado das instâncias podem alterar quais exemplos aparecem primeiro.

**Validade externa e de construto.** O catálogo foi gerado para a demonstração, inclusive a alta colaboração entre áreas. Sucesso estrutural e IDs válidos cobrem apenas parte da utilidade e da fundamentação. A amostra e o ambiente de tempo não sustentam inferência causal, comparação operacional em escala ou conclusão sobre a empresa.

**Conclusão.** A ferramenta recupera muitos vínculos corretos e reconheceu as quatro ausências, mas o recall integral é limitado e a linguagem perde alguns filtros. Há um erro de tratamento de intenção privada. Os registros dão base mensurável para a apresentação, com a integração real e a hipótese de redução de esforço ainda abertas.

**Próxima validação.** Executar os dois testes SQL na base descartável, completar o smoke e a homologação de câmera em desktop e 390 px, rodar os 11 casos reais conforme o manifesto e fazer revisão humana. Depois execute o piloto controlado. Uma etapa corporativa exigiria aprovação, base autorizada e minimizada, consentimento quando aplicável, amostragem de tarefas e critérios acordados com a organização. [Comandos](../README.md).
