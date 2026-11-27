# F01.2 — universo e grafo

[Comparação das seis vistas](comparacao.webp) · [Home](universo.webp) · [35%](tecnologia-35.webp) · [50%](tecnologia-50.webp) · [100%](tecnologia-100.webp) · [200%](tecnologia-200.webp) · [400%](tecnologia-400.webp)

Estas exportações de 1280 × 800 exercitam o desenho da cena de Tecnologia com o seed da aplicação. Um adaptador Canvas em GJS/Cairo executou as rotinas de desenho e compôs a textura local. Ele usa a família Noto Sans do sistema e aproxima o contorno do texto. As imagens cobrem a camada espacial. Os controles HTML, o perfil lateral e a composição feita pelo navegador exigem o teste Playwright.

## Causa e implementação

No desenho anterior, com escala projetada k, o raio visual de uma pessoa era proporcional a √k e a fonte acabava em max(9k, 10) pixels. O deslocamento da linha de base não dependia da caixa dos glifos. O mesmo texto em peso 600 servia para nomes e iniciais. Agora o projetor transforma uma vez as coordenadas dos pontos. O DPR se aplica à superfície. Raio, traço, inicial e nome são calculados em pixels CSS. O ajuste das iniciais usa a diagonal da caixa de tinta e centraliza sua extensão horizontal e vertical. O nome varia de 10 a 15 px, com 12 px a 100%.

A fonte Noto Sans fica no pacote e o desenho dos textos do grafo espera sua carga. A grade de colisão registra corpos de nós e caixas de rótulos. Seleção, hover, busca e resultados do assistente entram antes dos nomes comuns. Os testes exercitam disputas entre pessoas, projetos e competências. O zoom próximo permite exibir o cargo do colaborador selecionado ou sob o cursor.

O céu usa duas composições locais, horizontal e vertical. Uma faixa irregular mistura poeira, estrelas e nebulosidade. As duas galáxias contêm braços estelares com dispersão, inclinação e núcleo mais luminoso. Camadas animadas acrescentam cintilação, cometas e parallax. A concentração assimétrica de RH, o filamento de Operações e os braços de Tecnologia, Produto e Marketing diferenciam as regiões. As órbitas usam os períodos e sentidos da v2.6. A câmera move a cena e o fundo; os controles permanecem em HTML.

## Revisão e verificações

- Impeccable 4.11.1 carregou o contexto do projeto. A revisão direta das exportações levou a retirar o retângulo dos nomes comuns, preservar alguns nomes na vista distante e suavizar as partículas atrás dos nomes de departamento. O detector estático apontou o uso global de Inter. A tipografia aprovada do login foi preservada e a cena usa sua própria fonte local.
- Conferidas 15 combinações de filtro e zoom por rasterização isolada. Nos três filtros, as caixas de tinta dos rótulos desenhados ficaram separadas. As iniciais visíveis ficaram centradas a menos de 1 px por eixo e os quatro cantos da caixa ficaram dentro do círculo. Na vista de pessoas, 35% e 50% mostraram três nomes, enquanto 100% mostrou 27. A lista e a busca continuam disponíveis.
- O cenário Playwright existente cobre seleção e perfil. Um novo cenário registra Home, as cinco escalas e a posição da barra de câmera. O executável Playwright está ausente neste ambiente. A tentativa de captura com Impeccable e Brave falhou na criação de sockets antes da renderização. Fidelidade em navegador, toque e FPS continuam pendentes.
- A aplicação possui validação OpenSpec, schema Prisma, build, typecheck e Vitest pelo comando `pnpm check`. Não há script `lint` no monorepo. A execução final aprovou as 11 mudanças OpenSpec, schema Prisma, build, typecheck e 40 testes em sete arquivos. A suíte de regressão inclui proporção, colisões, prioridade e hit testing ao transladar a camada em DPR 2.

## Medições locais

Preparação do layout em Node 22, com uma rodada de aquecimento e oito amostras por volume. Os cenários maiores replicam grupos de dados sintéticos com identificadores distintos. A física é calculada na mudança de projeção. Para os grupos grandes, cada iteração alterna os pares que exercem repulsão e conserva todas as atrações por evidência.

| Pessoas | Arestas | Layout, mediana |
| ---: | ---: | ---: |
| 150 | 1.424 | 16,0 ms |
| 500 | 4.440 | 58,1 ms |
| 1.000 | 9.181 | 99,2 ms |

Em projeções a partir de 90 nós, uma superfície auxiliar tem margem de até 128 px para reaproveitar a rede durante o arraste. Os pontos de interação acompanham exatamente a translação. Seleção, hover, escala, fonte e consulta invalidam a camada. O pulso e as partículas continuam animados sobre ela. Em escala de visão geral, a malha passiva é amostrada acima de 1.800 arestas; todas as conexões selecionadas e evidências destacadas continuam disponíveis.

| Pessoas | Pequeno deslocamento com cache, mediana | Deslocamento forçando reconstrução, mediana |
| ---: | ---: | ---: |
| 150 | 2,1 ms | 73,0 ms |
| 500 | 1,9 ms | 76,6 ms |
| 1.000 | 1,9 ms | 134,4 ms |

No departamento de Tecnologia do seed, com 30 pessoas e 60 arestas, o desenho direto teve mediana de 14,0 ms e máximo de 15,6 ms nessa amostra.

Essas durações medem o adaptador de rasterização em CPU, com duas rodadas de aquecimento e 13 amostras. A composição HTML, o custo real de upload de texturas e a aceleração do navegador ficam fora dessa medição. Zoom contínuo e movimentos que invalidam a camada são os casos prioritários para medir a meta de 60 FPS no dispositivo demonstrativo.

## Arquivos

- `apps/web/src/Space.tsx`, `atlas.ts`, `graphPainter.ts` e `graphLabels.ts` concentram a cena, a física, o desenho e a geometria de texto.
- `apps/web/src/styles.css`, `apps/web/src/assets/` e `apps/web/public/licenses/atlas-sans.txt` entregam fundo, fonte e licença.
- `apps/web/test/graphLabels.test.ts` e `tests/e2e/foundation.spec.ts` cobrem as regressões.
- `DESIGN.md` e as specs e tarefas das mudanças `build-department-graph` e `build-organizational-universe` registram as decisões e os critérios de aceite.

Para produzir screenshots do navegador, prepare a base com `pnpm db:migrate` e `pnpm db:seed`, execute `pnpm build` e rode `pnpm test:e2e` com Chromium e Playwright instalados conforme o README. As capturas ficam nos resultados da suíte.
