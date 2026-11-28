# Encerramento técnico F05.1

Rodada de 28 de novembro de 2026, UTC. Repositório YouGraph confirmado pelo remoto e pelo caminho `/home/efsr/Documentos/Projetos/YouShop/Repo`. Aplicação preservada em `f7de65c`, com a F05 documentada em `93faa3d`. Nenhuma operação de escrita em produção.

| Verificação | Resultado |
| --- | --- |
| `pnpm check` | 104 aprovados, 0 reprovados, 2 ignorados. 14 mudanças OpenSpec válidas. Build, Prisma e typecheck aprovados. |
| Docker e PostgreSQL | `docker ps -a --filter name=yougraph-f05-pg` recebeu permissão negada no socket. `pg_isready -h 127.0.0.1 -p 55439` ficou sem resposta. Não foi possível confirmar existência do contêiner, iniciar a base ou executar guard, migrations e seed. Os dois testes opt-in não foram executados. |
| Playwright | Executável existente, sem reinstalação. `AI_ENABLED=false pnpm test:e2e` parou no startup do webServer. A execução direta de `pnpm start` confirmou `EPERM` ao abrir o servidor HTTP nesta sessão. Oito cenários previstos, zero executados. O P1001 da execução anterior foi reportado pelo responsável em outra rodada. |
| Smokes locais | Quatro GETs locais e o smoke local da IA bloqueados por `EPERM`, sem resposta HTTP. |
| Smokes públicos | **6/6 aprovados segundo o responsável**, em execução anterior. Nesta sessão, seis GETs terminaram em `EAI_AGAIN`, com zero respostas HTTP. |
| Groq real | Chave disponível na configuração local do YouGraph. `bash evaluation/scripts/run.sh real --initial` parou no DNS em `EAI_AGAIN`. Dos 11 casos previstos, zero iniciados, zero chamadas ou respostas do modelo. Sem rate limiting observado. `metrics.py` confirmou denominadores vazios. [Preflight](real-f051-preflight.json). |
| Benchmark e revisão | Diretório convencional exportado em `evaluation/work/diretorio` com 150 perfis, 40 projetos e 400 participações. Fichas preparadas em `evaluation/work`. O protocolo mantém oito famílias e 24 variantes. Zero participantes e medições. |

**Resultados disponíveis para apresentação.** O catálogo sintético, os 104 testes, o resultado público reportado e as métricas locais da F05. Na recuperação direta foram 98,51% de Precision, 60,27% de Recall integral e 74,79% de F1 micro, com sucesso estrutural de 33/35. A abstenção foi 4/4 nas três baterias locais. [Métricas preservadas](metrics.json) · [Evidências](../reports/presentation-evidence.md).

**Não medidas na F05.1.** Precision, Recall, F1, sucesso estrutural, latência média e mediana, tokens, abstenção e validade de ações da Groq real. Groundedness, alucinação e redução de esforço seguem sem revisão ou coleta humana. O catálogo não descreve funcionários reais nem mede impacto empresarial.

**Decisão de entrega.** Pronto para demonstrar o escopo homologado pelo responsável. Nenhum impedimento crítico identificado para a demonstração. PostgreSQL real e Playwright são pendências para uma homologação automatizada integral. Groq real, revisão humana e benchmark são opcionais para o encerramento técnico e necessários para sustentar as respectivas alegações. O modo demonstrativo oferece um caminho com evidências já medidas. [Protótipo](https://yougraph-mu.vercel.app) · [Repositório](https://github.com/edu74narut/YouGraph).
