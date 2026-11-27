# Análise da referência v2.6

O arquivo recebido estava em `../Especificações do pjt/yougraph-universo-v2.6.html`. A cópia canônica [yougraph-v2.6.html](yougraph-v2.6.html) preserva os 75.864 bytes e o SHA-256 `7a1771ca19de8d7d3bb473e3cee2c87c22bdbba18cfccc35e5ec2c8381c32392`.

O HTML combina CSS acumulado, SVG decorativo e JavaScript com estado em memória. A análise considera a cascata final e as rotas por estado. Os números e os arranjos exatos de dados do protótipo servem à demonstração visual.

| Elemento | Comportamento da v2.6 |
| --- | --- |
| Entrada | Campo espacial e rede esquemática à esquerda, formulário e seletor de papel à direita. Campos de credenciais desabilitados. O protótipo oferece colaborador e RH. |
| Navegação | Barra de 68 px em desktop, busca rápida por pessoa/projeto, avatar próprio, saída e abas Universo, Projetos, Minha carreira e RH conforme papel. Busca global some no breakpoint de 800 px. |
| Home | Tecnologia a 25%/35%, Produto a 70%/33%, RH a 49%/51%, Operações a 23%/76% e Marketing a 76%/74%. Núcleos com ícone, nome e contagem. Nenhuma aresta entre departamentos. |
| Órbitas | Tecnologia com 35 partículas e três braços (83 s), Produto com 24 e dois braços (108 s, reversa), RH com 17 (124 s), Operações com 42 e distribuição achatada (97 s, reversa), Marketing com 29 e quatro braços (115 s). Pausa congela órbitas e cintilação. |
| Profundidade | Estrelas de fundo, meio e frente com tamanhos, luminâncias e deriva diferentes. Camada intermediária com banda diagonal. Nebulosas discretas, vinheta, cometas e uma onda decorativa. |
| Câmera | Arraste em duas dimensões com limiar de 6 px sobre os nós, captura de ponteiro, inércia exponencial e zoom ancorado no cursor entre 35% e 400%. Translação da câmera e animação de entrada vivem em camadas separadas. Parallax limitado no fundo. Zoom e centralização possuem botões. |
| Entrada em área | Salto cromático usando o tom da área. O conteúdo muda após cerca de 220 ms da transição de aproximadamente 950 ms. A cena interna faz um mergulho visual de 720 ms. Movimento reduzido pula o salto. |
| Grafo | Pessoas com iniciais. Filtros Pessoas, Projetos e Competências, com arestas deduplicadas. Posicionamentos calculados em anel ou grade. Seleção desloca a composição para acomodar a prévia, colore arestas vizinhas, dispara pulsos e partículas. |
| Páginas complementares | Perfil com abas e hero com barra lima. Projetos com catálogo, equipe e modal de contribuição. PDI privado por padrão, com ramificações. RH com totais e conhecimentos por área. O botão circular inferior direito abre a consulta contextual. Escape fecha sobreposições. |

A reconstrução mantém a hierarquia, composição e linguagem do movimento. Requisitos do produto acrescentam o papel de liderança, acessibilidade nas interações, contagens persistidas, física do grafo, autorização no servidor e evidências rastreáveis. A cor aleatória fica restrita à decoração. A orientação contra grandes elipses luminosas se aplica também à onda decorativa da referência.

Verificação no ambiente atual: Brave headless abortou em operações de socket e Firefox headless encerrou com sinal 11. A inspeção de código e a execução do JavaScript com DOM mínimo verificam lógica e estrutura. A revisão visual em navegador, incluindo responsividade e movimento, permanece pendente.
