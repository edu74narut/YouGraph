# Design do YouGraph

A Home é uma cena espacial navegável. A gestão fica nas rotas secundárias. O grafo ocupa o espaço disponível e os controles ficam nas bordas. Leia a [análise da referência](docs/reference/analise-v2.6.md) antes de implementar a cena.

## Colors

| Token | Valor | Aplicação |
| --- | --- | --- |
| Verde-lima | `#A9EF16` | Ação principal, estado ativo, foco e realce da IA |
| Azul institucional | `#173153` | Superfícies, barras e estrutura |
| Fundo espacial | `#080F1E` | Fundo da cena |
| Azul luminoso | `#8EDBFF` | Tecnologia e pontos de luz |
| Texto principal | `#F0F4FA` | Títulos e texto de leitura |

Produto usa lilás, RH lima, Operações turquesa e Marketing âmbar como cores decorativas locais. Seleção de pessoas usa uma cor decorativa alternada, com estado também indicado por texto e contorno. O assistente usa verde para destaque persistente de evidências.

## Typography

Use Inter com fallback de sistema e preserve a fonte local Atlas Sans no Canvas. Mantenha nomes legíveis sobre área de baixa luminância.

## Layout

A entrada divide espaço e formulário em desktop e empilha em telas estreitas. A Home usa cinco órbitas distintas com núcleos rotulados imóveis, estrelas em camadas, nebulosas discretas e fundo sem conexões decorativas. Conserve os agrupamentos relativos em telas largas. Em telas estreitas, redistribua os núcleos e ofereça uma lista navegável. Evite contornos luminosos grandes, brilho dominante e painéis sobre a cena.

O grafo de departamento mantém título e filtros no alto, câmera na parte inferior, prévia lateral e assistente circular à direita. A prévia mostra competências, projetos e caminho para o perfil. Perfis usam breadcrumb, cabeçalho com avatar, dados profissionais e abas. A árvore de carreira mostra ações escolhidas pelo colaborador, com progresso legível em texto.

Use elementos focáveis no DOM com nomes acessíveis, contraste WCAG AA, alvos de toque adequados, foco visível e retorno de foco após fechar painéis. Ações essenciais também funcionam por teclado. Em movimento reduzido, a entrada fica imediata, sem inércia, parallax, órbitas contínuas ou partículas de seleção.

## Movimento

O fundo estrelado e as órbitas avançam continuamente entre as projeções. Centralizar interpola posição e zoom em 500–900 ms no loop do Canvas. Arraste, setas e zoom assumem o controle a partir do enquadramento atual. Ao alternar modos no mesmo departamento, conserve a câmera e dissolva a projeção anterior. Painéis entram pela borda de origem e saem mais rapidamente. Abas e feedbacks usam transições breves de opacidade. Em movimento reduzido, a interface apresenta o estado de destino imediatamente.

## Components

Campos de formulário usam o mesmo fundo escuro, borda azul discreta, raio de 8 px, tipografia Inter e foco verde-lima. Rótulos ficam acima dos controles e mensagens próximas ao grupo que as originou. Selects mantêm a interação nativa por teclado e recebem uma seta vetorial lima. O switch de visibilidade usa `role="switch"`, foco visível e rótulo textual para os estados privado e compartilhado. Botões de salvar mostram carregamento e confirmação; erros preservam o conteúdo digitado. Em telas estreitas, campos lado a lado passam a uma coluna.

Os botões de edição acompanham o título da seção. O grupo de ações reúne salvar e cancelar. Ações destrutivas usam tom rosado e a exclusão de conta fica na seção Conta. Feedbacks ficam junto da ação que os gerou. Use ícones Lucide de traço consistente.

## Revisão de implementação do F01

O login usa composição dividida, tipografia de leitura e ação lima. Na Home, os cinco núcleos seguem as posições relativas da v2.6 em desktop. A nuvem de cada área usa um gerador determinístico e órbita própria. Os controles de câmera e a lista ficam na borda inferior. Em celular os núcleos passam a ocupar alturas distintas para separar os nomes. No departamento os nós usam iniciais, a prévia fornece identificação por texto e os projetos têm contorno quadrado.

A leitura de código com as rubricas de crítica e auditoria do Impeccable identificou três pontos concretos. Busca e filtros disputavam a mesma faixa em celular. A simulação podia deixar boa parte de um departamento fora da vista inicial. A consulta também precisava devolver o foco após Escape. As correções reservam faixas separadas, ajustam a projeção aos limites da cena e devolvem o foco ao botão do assistente. Na projeção mais densa, o zoom revela os nomes e a busca continua disponível em todas as escalas.

A revisão considerou tipografia, paleta, composição, contraste dos estados, navegação e movimento reduzido pelo código. Ainda falta revisão renderizada da fidelidade à v2.6, legibilidade sobre o campo estelar, interação por toque e tempo de quadro em dispositivos reais. A execução dos detectores locais requer instalar o Impeccable. [Fluxo oficial de revisão](https://impeccable.style/docs/).

Contraste calculado para cores sólidas do F01: texto principal sobre fundo espacial 17,34:1, texto secundário sobre a prévia 9,23:1, texto escuro sobre a ação lima 12,03:1 e azul luminoso sobre fundo espacial 12,51:1. A verificação em tela continua necessária nas áreas onde estrelas passam atrás das legendas.

## Tipografia e profundidade da cena F01.2

No grafo, a câmera projeta somente posições. O desenho usa pixels CSS e o DPR determina a resolução da superfície. A fonte local do mapa é um subconjunto latino variável de Noto Sans, carregado antes da medição. A 100% o nome tem 12 px, peso 400. Na seleção passa a 600. Entre 35% e 400% o tamanho varia de 10 a 15 px. O raio cresce em outra curva, limitada, e a caixa de tinta das iniciais determina sua centralização e seu ajuste dentro do disco.

A leitura se organiza por distância. Até 75% predominam núcleos de luz e poucos nomes. A partir de 78% as iniciais aparecem em pessoas. Seleção, hover, correspondência da busca e evidências têm prioridade em qualquer escala. A partir de 180% a pessoa sob o cursor ou selecionada pode mostrar seu cargo. Cada rótulo reserva espaço em tela; os demais disputam posições abaixo e acima do nó. Um contorno escuro discreto protege a leitura dos nomes comuns. A seleção tem um fundo de contraste e a cor do pulso é decorativa.

A faixa de poeira, as nebulosas e as duas galáxias inclinadas ficam em uma textura local, independente dos núcleos interativos. Estrelas de primeiro plano cintilam e se deslocam mais que o fundo. O suporte à redução de movimento congela essa profundidade ambiental. A ilustração de entrada conserva o tratamento aprovado do login. Em projeções densas, uma superfície auxiliar guarda a rede com margem para pequenas translações da câmera.

## Minha carreira

O objetivo ocupa uma superfície de destaque com edição no próprio bloco. A trilha combina porcentagem, texto de progresso e etapas conectadas, com controle por teclado e estado de conclusão legível. A seleção de competências usa busca e chips removíveis. Pessoas e projetos aparecem em listas com as evidências que os relacionam ao objetivo. Em celular, as listas ficam em coluna única.
