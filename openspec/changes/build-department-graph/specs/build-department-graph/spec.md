## ADDED Requirements

### Requirement: Relações rastreáveis
O grafo SHALL derivar nós e conexões de projetos e competências persistidos.

#### Scenario: Filtrar por projeto
- **WHEN** o usuário alterna para Projetos
- **THEN** vê projetos relacionados à área com vínculos que apontam para evidências cadastradas.

### Requirement: Câmera e seleção
A cena SHALL oferecer física, pesquisa, zoom ancorado, pan livre, inércia e prévia com realce contextual.

#### Scenario: Selecionar dois nós em sequência
- **WHEN** o usuário seleciona pessoas diferentes
- **THEN** cada prévia corresponde ao nó, realça conexões e usa cor decorativa diferente da anterior, pulando partículas em movimento reduzido.

### Requirement: Orçamento de quadro
A cena SHALL ser medida nas condições documentadas para 150 pessoas e 600 arestas.

#### Scenario: Navegação por 10 segundos
- **WHEN** a simulação estabiliza na cena de referência
- **THEN** o p95 de frame fica em até 20 ms desktop e 33 ms mobile, ou a mudança permanece aberta com o resultado medido.

### Requirement: Tipografia adaptativa
A cena SHALL projetar posições em pixels CSS e mostrar rótulos medidos com prioridade por seleção, hover, busca e evidência.

#### Scenario: Explorar de 35% a 400%
- **WHEN** a pessoa amplia ou reduz o grafo
- **THEN** as iniciais visíveis cabem no círculo, rótulos aceitos não se sobrepõem e a lista permite acessar os nomes ocultos.
