## 1. Implementação e avaliação

- [x] Entregar recuperação tipada, isolamento, cotas, continuidade e evals determinísticas.
- [x] Implementar adaptador Groq e testar transporte, chamadas e seleção com respostas simuladas.
- [x] Integrar painel, links e grafo de evidências com testes de contrato e projeção.
- [ ] Validar o fluxo no navegador com PostgreSQL nativo acessível.
- [ ] Executar consultas e medir latência e tokens com chave Groq autorizada.

## 2. Estabilização F03

- [x] Classificar falhas do provedor e validar o comportamento com transporte simulado.
- [x] Validar continuidade, isolamento e cota para contas persistentes com o adaptador Prisma simulado.
- [x] Limitar a projeção enviada ao provedor e testar referências e objetivo privado.
- [ ] Executar o probe e o smoke real com acesso à Groq e PostgreSQL. As tentativas retornaram `EAI_AGAIN` e `EPERM`.

O responsável aprovou manualmente o fluxo real da Groq após substituir a chave. Não foram registrados tokens, latência ou resultados por pergunta nessa aprovação. As verificações automatizadas com banco real e navegador continuam pendentes.
