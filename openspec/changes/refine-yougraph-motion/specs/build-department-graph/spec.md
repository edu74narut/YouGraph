## ADDED Requirements

### Requirement: Continuidade entre projeções
O mapa SHALL manter a camada ambiente e preservar a câmera ao alternar modos no mesmo departamento.

#### Scenario: Trocar de modo com a câmera deslocada
- **WHEN** o usuário alterna entre Pessoas, Projetos e Competências
- **THEN** o conteúdo do grafo muda no enquadramento atual com transição visual e os controles ficam disponíveis.

#### Scenario: Solicitar movimento reduzido
- **WHEN** a preferência de movimento reduzido está ativa e o usuário centraliza ou troca de modo
- **THEN** o destino aparece imediatamente, com o ambiente estático e os destaques de evidência legíveis.
