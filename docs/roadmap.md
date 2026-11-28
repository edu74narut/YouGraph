# Roadmap da demonstração

Prazo final: domingo, 29 de novembro de 2026, à noite, no fuso America/Fortaleza. Mudanças pequenas e critérios de aceitação em [OpenSpec](../openspec/changes/). As datas abaixo orientam a ordem de execução e não representam funcionalidades entregues.

| Janela | Entrega verificável | Mudanças |
| --- | --- | --- |
| 27/11 | Fundação, sessão demo e primeira cena do Universo com a linguagem v2.6 | `bootstrap-foundation`, `add-demo-session`, `build-organizational-universe` |
| 28/11 | Relações abundantes, grafo interativo, perfis ricos e contribuições persistidas | `seed-synthetic-directory`, `build-department-graph`, `add-professional-profiles`, `add-project-contributions` |
| 29/11 | Consultas fundamentadas com LLM real, evidências e realce. Smoke da URL para avaliadores, após autorização | `add-evidence-assistant`, `publish-public-demo` |
| Após validar os fluxos prioritários | PDI simples, ofertas de mentoria e agregados de RH | `add-career-mentoring`, `add-hr-overview` |

O Universo pode começar com o catálogo básico de departamentos, ao lado da carga completa. Para o LLM, vá primeiro de React e checkout até a seleção de evidências e o realce. As demais intenções reaproveitam o fluxo. Reserve a última janela para validar a URL pública em um navegador novo.

Se houver risco ao prazo, reduza edição de perfil a bio e experiências e use um formulário de contribuição. Mantenha o planejamento de carreira em um objetivo com lista de ações e progresso. A visão de RH pode iniciar com os agregados da organização e atalhos para as áreas. Adie gráficos de gestão adicionais. Preserve a fidelidade da cena, as relações persistidas e a verificação com LLM real.


## Encerramento das fases F00 a F03

- F02 aprovada pelo responsável, incluindo as funcionalidades profissionais e os refinamentos visuais.
- F03 aprovada manualmente pelo responsável após a substituição da chave da Groq. A aprovação confirma o funcionamento da integração real, sem registrar métricas ou resultados por consulta.
- As verificações automatizadas de fluxo em PostgreSQL real e navegador seguem pendentes. Testes determinísticos e com transporte simulado têm cobertura própria e não substituem avaliações do LLM real.
- A F04 cobre hospedagem e verificação da URL publicada. A F05 cobre benchmarks de latência, tokens e qualidade factual.
