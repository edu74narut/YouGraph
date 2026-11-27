# Design do YouGraph

A Home é uma cena espacial navegável. A gestão fica nas rotas secundárias. O grafo ocupa o espaço disponível e os controles ficam nas bordas. Leia a [análise da referência](docs/reference/analise-v2.6.md) antes de implementar a cena.

| Token | Valor | Aplicação |
| --- | --- | --- |
| Verde-lima | `#A9EF16` | Ação principal, estado ativo, foco e realce da IA |
| Azul institucional | `#173153` | Superfícies, barras e estrutura |
| Fundo espacial | `#080F1E` | Fundo da cena |
| Azul luminoso | `#8EDBFF` | Tecnologia e pontos de luz |
| Texto principal | `#F0F4FA` | Títulos e texto de leitura |

Use Inter com fallback de sistema, nomes legíveis sobre área de baixa luminância e ícones Lucide de traço consistente. Produto usa lilás, RH lima, Operações turquesa e Marketing âmbar como cores decorativas locais. Seleção de pessoas usa uma cor decorativa alternada, com estado também indicado por texto e contorno. O assistente usa verde para destaque persistente de evidências.

A entrada divide espaço e formulário em desktop e empilha em telas estreitas. A Home usa cinco órbitas distintas com núcleos rotulados imóveis, estrelas em camadas, nebulosas discretas e fundo sem conexões decorativas. Conserve os agrupamentos relativos em telas largas. Em telas estreitas, redistribua os núcleos e ofereça uma lista navegável. Evite contornos luminosos grandes, brilho dominante e painéis sobre a cena.

O grafo de departamento mantém título e filtros no alto, câmera na parte inferior, prévia lateral e assistente circular à direita. A prévia mostra competências, projetos e caminho para o perfil. Perfis usam breadcrumb, cabeçalho com avatar, dados profissionais e abas. A árvore de carreira mostra ações escolhidas pelo colaborador, com progresso legível em texto.

Use elementos focáveis no DOM com nomes acessíveis, contraste WCAG AA, alvos de toque adequados, foco visível e retorno de foco após fechar painéis. Ações essenciais também funcionam por teclado. Em movimento reduzido, a entrada fica imediata, sem inércia, parallax, órbitas contínuas ou partículas de seleção. Ofereça pausa para a animação ambiente.
