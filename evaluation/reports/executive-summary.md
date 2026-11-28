# YouGraph · Resumo executivo F05

**Encerramento F05.1.** O protótipo está pronto para demonstração no escopo homologado pelo responsável, que reportou 6/6 smokes públicos aprovados. A nova execução local reafirmou 104 testes aprovados. DNS e permissões do ambiente impediram confirmar Groq, PostgreSQL e navegador nesta rodada. As métricas do pitch continuam sendo as de recuperação sintética e integração simulada. [Registro da rodada](../results/closure-f051.md) · [Repositório](https://github.com/edu74narut/YouGraph).

O YouGraph investiga como tornar conhecimentos profissionais e relações de colaboração mais fáceis de localizar. A hipótese é que mostrar conexões e suas fontes pode diminuir o esforço de descoberta. A rodada usou exclusivamente dados sintéticos. Ainda não houve estudo de produtividade ou pesquisa com funcionários da YouShop.

**Como funciona.** A interface em React e Canvas mostra departamentos, competências, pessoas, projetos e relações. O assistente consulta registros permitidos e apresenta evidências navegáveis. Quando o modo real é aplicável, o GPT-OSS 20B planeja uma ferramenta e/ou seleciona candidatos. O backend valida IDs e monta a resposta. Consultas à própria carreira podem rodar localmente. A arquitetura usa Express, Prisma, PostgreSQL, Vercel, Neon e GroqCloud.

**O que foi medido.** O catálogo tem **150 colaboradores fictícios, 5 departamentos, 40 projetos, 110 competências, 400 participações com contribuição e 26 ofertas de mentoria**. Foram encontrados **1.424 pares de colaboradores** em projetos comuns. As ferramentas diretas tiveram **98,51% de Precision** e **60,27% de Recall integral**, ambas micro, em 35 casos. Passaram **33/35 tarefas diretas**, **34/40 do assistente determinístico** e **36/40 da integração simulada**. Os três grupos reconheceram as quatro ausências de evidência. A suíte padrão aprovou **104 testes**.

**O que precisa melhorar.** Alguns caminhos perderam combinações de filtros. Uma consulta sobre objetivo privado de terceiros mostrou o objetivo do próprio titular, sem expor o valor de outra pessoa no ensaio. A aplicação restringe acesso por sessão e papel, mantém compartilhamento voluntário, valida evidências e controla cotas. Cenários locais e simulados fornecem evidência sobre esses controles no escopo testado.

**Viabilidade e limites.** O protótipo compila e passou nas verificações automatizadas disponíveis. Os planos gratuitos têm limites operacionais. A rodada atual não confirmou latência hospedada, consumo da Groq ou rendimento em grande escala. DNS e sockets impediram a nova rodada Groq, os smokes, os testes SQL e o navegador. O benchmark de esforço está preparado, com zero participantes até aqui. Resultados simulados e recuperação local não descrevem a qualidade do GPT-OSS 20B real.

[Protótipo publicado](https://yougraph-mu.vercel.app) · [Relatório técnico](technical-report.md) · [Evidências rastreáveis](presentation-evidence.md)
