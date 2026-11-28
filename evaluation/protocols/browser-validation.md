# Roteiro de navegador

**Estado da F05.** Execução automatizada e inspeção renderizada pendentes. Siga a preparação da [base exclusiva](../README.md#postgresql-exclusivo-e-testes-de-navegador). Sirva o build local e use as três identidades fictícias. Use navegador Chromium em 1366×768 e 390×844. Registre versão, viewport, DPR, dispositivo, tipo de entrada e preferência de movimento. Aplique os passos em sessão limpa e repita com movimento reduzido.

| Fluxo | Evidência a guardar |
| --- | --- |
| Entrada, login, favicon e Home | Favicon em resposta 200 com SVG, entrada legível, constelações visíveis e controles sem Pausar. Verifique teclado e toque. |
| Navegação entre departamentos | Abra áreas pelo núcleo e pela Lista. Volte ao Universo. Registre a transição e o foco. |
| Zoom e pan | Arraste com mouse e toque. Gire a roda sobre um nó e use os botões. O ponto do cursor deve continuar ancorado, e os controles permanecem estáveis. |
| Centralização | Parta de posições e escalas diferentes. Grave antes, durante e depois. Interrompa com arraste, setas e roda. Clique duas vezes em Centralizar. Confirme destino final e que estrelas seguem animadas. |
| Modos e resultados | Alterne Pessoas, Projetos e Competências enquanto a câmera está deslocada. Confirme que a posição é preservada, os nós correspondem ao modo e as evidências do assistente destacam somente os IDs mostrados. |
| Perfil e painéis | Abra e feche prévia, Lista e assistente com mouse e teclado. Em Conexões, verifique uma linha antes de Conexões por projeto. Confira Espaço/Enter, retorno de foco, rolagem e separadores das abas. |
| Projetos, carreira e mentoria | Veja participantes de áreas distintas, navegue a uma contribuição, atualize um objetivo em conta de teste, observe o progresso e a disponibilidade voluntária. |
| Movimento reduzido | Confirme centralização imediata, sem inércia, transições espaciais, órbitas contínuas ou partículas. Verifique que texto, foco e destaques continuam acessíveis. |

Os testes [foundation](../../tests/e2e/foundation.spec.ts) e [movimento normal](../../tests/e2e/f05-motion.spec.ts) complementam a inspeção. Registre vídeos ou quadros intermediários de câmera e painel. Capturas únicas documentam composição. Para quadro em escala, siga o orçamento descrito na [arquitetura](../../docs/arquitetura.md), com cena, hardware e duração registrados. Não trate a primeira navegação como cold start sem evidência.
