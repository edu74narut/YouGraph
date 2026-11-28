## Implementação e homologação

- [x] Padronizar seletor, rótulos, alinhamento e responsividade do cadastro.
- [x] Separar edição de apresentação e competências com switch acessível, estados vazios, sucesso, erro e carregamento.
- [x] Padronizar feedback e carregamento em contribuição, objetivos, progresso e mentoria.
- [x] Usar as mesmas iniciais no avatar e nos nós; posicionar nós sem relações sem criar arestas.
- [x] Cobrir em teste a visibilidade privada, compartilhada e revogada; conferir diretório e recuperação da IA.
- [x] Validar OpenSpec, typecheck e testes direcionados.
- [ ] Revisar cadastro e perfil renderizados em desktop e 390 px com navegador.
- [ ] Aplicar migration e confirmar cadastro, edições, compartilhamento, seed não destrutivo e sessão após reinício em PostgreSQL real.

## Revisão F02.3

- [x] Executar o detector do Impeccable antes e depois do polimento. A busca estática encontrou apenas o aviso de uso da fonte Inter, aprovada para a aplicação.
- [x] Corrigir as lacunas de contexto apontadas pelo doctor. Após a atualização, resta a sugestão de compactar o DESIGN.md.
- [x] Revisar a hierarquia de ações, os estados de formulário e o foco por teclado no código.
- [ ] Confirmar os fluxos renderizados em 1920, 1366, 768 e 390 px. Vite retornou `listen EPERM`, a captura do Impeccable falhou ao iniciar o navegador e `pnpm test:e2e` encontrou `playwright: command not found`.

O responsável aprovou manualmente a identidade visual e os fluxos da F02. A verificação automatizada nos tamanhos especificados continua pendente.
