## Implementação e verificação

- [x] Refinar câmera, navegação espacial e transição entre projeções.
- [x] Refinar painéis, abas e feedback profissional e corrigir os separadores.
- [x] Validar OpenSpec, build, tipos e suíte relevante.
- [ ] Revisar os fluxos renderizados em desktop e 390 px com e sem movimento reduzido.

`pnpm check` aprovou 14 mudanças OpenSpec, a validação do schema, o build, os tipos e 104 testes. Dois testes de integração PostgreSQL ficaram desativados por configuração. `pnpm exec vitest run apps/web/test` aprovou 34 testes de frontend, incluindo interpolação, limites, âncora de zoom, interrupção, inércia e movimento reduzido.

O detector estático do Impeccable apontou a fonte Inter antes e depois. A tipografia segue a referência aprovada. O Vite falhou com `listen EPERM`. `impeccable shot` e `impeccable motion-capture` falharam ao iniciar o Brave por bloqueio de socket, e o Firefox headless encerrou com sinal 11. `pnpm test:e2e` encontrou `playwright: command not found`. A homologação visual e a medição de tempo de quadro permanecem pendentes.
