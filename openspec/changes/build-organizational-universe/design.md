## Context

A Home é o primeiro contato depois da entrada demonstrativa. A composição de referência está em [análise da v2.6](../../../docs/reference/analise-v2.6.md). A página abre as rotas /universo e /departamentos/:slug. A segunda ganha o grafo completo em sua própria mudança.

## Decisions

- Compor nebulosa e vinheta em CSS com três planos estelares e um Canvas para órbitas. Controles HTML ficam acima do Canvas com ícones Lucide, rótulos fixos e foco visível. Em desktop, manter a composição assimétrica da referência. Em tela estreita, redistribuir os núcleos e oferecer lista de áreas.
- Manter o catálogo visual por slug e receber nome e contagem pelo endpoint de departamentos. TanStack Query controla carregamento, erro com nova tentativa e estado vazio. Tailwind incorpora os tokens de DESIGN.md. URLs ficam a cargo do React Router.
- A câmera converte coordenadas de cena para tela e preserva a posição do mundo sob o cursor quando a escala muda. Pan usa captura de ponteiro e desaceleração baseada em tempo. Zoom por botões e centralização também funcionam por teclado. As transformações de entrada ficam independentes da câmera.
- Motion coordena o salto cromático e troca de rota. Quando a preferência é de movimento reduzido, o salto e os efeitos contínuos são suspensos. A preferência também desabilita inércia. O controle Pausar congela o ambiente, e o foco vai para o título do destino.
- Limitar o DPR do Canvas, reutilizar partículas semeadas e pausar o ciclo quando a página fica oculta. Uma única rotina de desenho atualiza órbitas e evita alterar o estado React por frame.

| Área | Direção e composição de referência |
| --- | --- |
| Tecnologia | Três braços, 35 pontos, ~83 s, normal |
| Produto | Dois braços, 24 pontos, ~108 s, inversa |
| Recursos Humanos | Núcleo compacto, 17 pontos, ~124 s, normal |
| Operações | Campo achatado, 42 pontos, ~97 s, inversa |
| Marketing | Quatro braços, 29 pontos, ~115 s, normal |

Verificar a cena em 1440×900 e 390×844, com órbitas pausadas para comparação e também em movimento. Teste a invariância do ponto sob o cursor, centralização, acionamento por teclado e retorno do departamento. Registre diferenças visuais antes de considerar a mudança concluída.
