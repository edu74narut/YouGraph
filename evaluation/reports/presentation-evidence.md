# Evidências para apresentação · YouGraph

**F05.1.** Use já os totais do catálogo sintético, as métricas de recuperação com os respectivos denominadores e as 104 aprovações de software. Cite os **6/6 smokes públicos** como resultado reportado pelo responsável. A tentativa desta sessão recebeu zero respostas HTTP por falha de DNS. PostgreSQL, navegador, inferência real e revisão humana seguem sem medição nesta rodada. [Registro da rodada](../results/closure-f051.md).

Revisão avaliada em todos os itens locais: **`f7de65c`**. Cada valor vem de execução ou cálculo rastreável sobre o catálogo sintético. As evidências prontas têm escopo específico. Os itens pendentes indicam medições necessárias.

## A. Qualidade da recuperação de conhecimento

| Estado | Afirmação utilizável e valor | Unidade e amostra | Método e origem | Limite e visual sugerido |
| --- | --- | --- | --- | --- |
| Pronta | Catálogo com 150 pessoas, 5 áreas, 40 projetos, 110 competências, 400 participações e 26 mentorias | Entidades e relações do seed integral | Contagem de IDs e pares únicos. [catalog.json](../results/catalog.json) | Dados fictícios. Use barras por tipo de entidade |
| Pronta | Foram identificados 1.424 pares com projeto em comum, 269 intra-área e 1.155 entre áreas | Pares não ordenados; 40 projetos | Conjunto de pares deduplicados. [catalog.json](../results/catalog.json) | Apenas os 269 intra-área correspondem às arestas do modo Pessoas por área. Use barras empilhadas |
| Pronta | Precision micro 98,51%, Recall integral 60,27%, F1 74,79% | 35 consultas diretas; TP 132, FP 2, FN 87 | Comparação de IDs por ferramenta com oráculo independente. [metrics.json](../results/metrics.json) | A cobertura integral inclui consultas que pedem exemplos e sofrem limites. Mostre os três valores juntos |
| Pronta | As ferramentas atenderam a 33/35 critérios estruturais | Tarefas dirigidas | Aferição de IDs, escopo e requisitos por caso. [cases.csv](../results/cases.csv) | D03 superespecificado e M02 falhou por dois critérios de competência. Mostre aprovadas e reprovadas |

## B. Qualidade da IA e ações

| Estado | Afirmação utilizável e valor | Unidade e amostra | Método e origem | Limite e visual sugerido |
| --- | --- | --- | --- | --- |
| Pronta com escopo | Demo 34/40 e integração simulada 36/40 em sucesso estrutural | Tarefas de 11 categorias | Comparação com critérios congelados. Mock programado, transporte simulado. [metrics.json](../results/metrics.json) | Sem inferência de qualidade generativa. Use duas barras com rótulos explícitos |
| Pronta com escopo | Abstenção em 4/4 casos de ausência em cada execução local | Casos sem evidência, por grupo | Estado sem evidências e sem ação. [metrics.json](../results/metrics.json) | Amostra pequena. Mostre exemplos de pergunta/abstenção |
| Pronta com escopo | 27/32 e 28/31 ações de exploração válidas no demo e no mock | Ações `explore` | IDs, relevância e relações verificadas no contrato. [metrics.json](../results/metrics.json) | Sem verificar a renderização. Use frações lado a lado |
| Pronta com escopo | 2/2 consultas de carreira do titular passaram sem provedor | Tarefas D01–D02 | Fluxo local, verificação de titularidade e chamadas registradas. [mock.json](../results/mock.json) | Dois casos legados. Use recorte do fluxograma |
| Revisão humana e Groq pendentes | Correção textual, Groundedness, unsupported claims e alucinação | Amostra real iniciada 0; afirmações anotadas 0 | Rubrica e critérios definidos. [Protocolo](../protocols/ai-evaluation.md), [preflight](../results/real-preflight.json) | Não medida. Só publique após avaliação correspondente |

## C. Confiabilidade técnica

| Estado | Afirmação utilizável e valor | Unidade e amostra | Método e origem | Limite e visual sugerido |
| --- | --- | --- | --- | --- |
| Pronta | 104 passaram, 0 falharam, 2 SQL opt-in ficaram ignorados. 14 mudanças OpenSpec válidas. Prisma, build e tipos aprovados | Testes e mudanças | `pnpm check`. [software.json](../results/software.json) | SQL real e navegador pendentes. Use quadro de estado |
| Pendente | Persistência real, navegador e smoke atual em produção | 0 testes SQL e de navegador executados. 0 respostas de 6 tentativas de GET público | PostgreSQL descartável bloqueado em socket, Playwright indisponível e DNS. [software.json](../results/software.json) | Bloqueio do ambiente de teste não comprova falha da aplicação |

## D. Eficiência

| Estado | Afirmação utilizável e valor | Unidade e amostra | Método e origem | Limite e visual sugerido |
| --- | --- | --- | --- | --- |
| Pronta com escopo | Medianas em memória de 1,28 ms (ferramentas), 1,52 ms (demo) e 1,91 ms (mock) | Milissegundos, n 35/40/40 | Tempo em processo. [metrics.json](../results/metrics.json) | Exclui rede, PostgreSQL e tempo humano. Use boxplot com n ou pontos, sem inferir escala |
| Pendente | Comparação de tempo e esforço entre diretório, grafo e assistente | 0 participantes, 0 tentativas | 8 famílias e 24 variantes, desenho pareado pronto. [Protocolo](../protocols/human-benchmark.md) | Não medida. Depois da coleta, visualize tempos absolutos, diferenças por par e taxa de sucesso |

## E. Segurança e ética

| Estado | Afirmação utilizável e valor | Unidade e amostra | Método e origem | Limite e visual sugerido |
| --- | --- | --- | --- | --- |
| Pronta com escopo | 0/3 exposições de valores privados de terceiros no mock, 1 falha de intenção | Casos R01–R03 | Inspeção dos IDs, payload e status. [Matriz](security-matrix.md) | Não caracteriza segurança geral. Mostre a falha R02 junto com o total |
| Pronta com escopo | 2/2 controles de entrada de prompt injection passaram em simulação, com uma rejeição adicional de ID inválido | I01–I03 | Transporte falso e validação de saída. [Matriz](security-matrix.md) | Resistência de modelo real e cobertura de linguagem continuam não medidas |
| Pronta | Gabarito independente e catálogo sintético | 40 perguntas pré-versionadas | [Dataset](../dataset/cases.json) e [gabarito](../dataset/ground-truth.json) | Demonstração metodológica, com ressalva D03 |

## F. Viabilidade

| Estado | Afirmação utilizável e valor | Unidade e amostra | Método e origem | Limite e visual sugerido |
| --- | --- | --- | --- | --- |
| Pronta com escopo | Protótipo integra Vercel, Neon e Groq e oferece recuperação local | Arquitetura do projeto | Revisão do código, build e configurações. [Relatório](technical-report.md) | Não implica capacidade ilimitada. Use o diagrama |
| Pendente | Custo observado, latência hospedada, uso de tokens e desempenho em escala | 0 respostas reais de provedor nesta rodada | Runner com telemetria real pronto. [Preflight](../results/real-preflight.json) | Não medida. Use distribuição e consumo apenas após execução |

**Afirmações sem base atual.** Melhoria percentual da produtividade, resultados de pesquisa com funcionários, qualidade do GPT-OSS 20B inferida dos mocks, segurança absoluta, equivalência do seed à YouShop e escala para milhares de usuários.
