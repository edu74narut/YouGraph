## MODIFIED Requirements

### Requirement: Navegação espacial
A Home SHALL oferecer pan livre, zoom no cursor, botões de zoom, centralização e lista, com movimento ambiente contínuo quando a preferência de redução de movimento estiver desativada.

#### Scenario: Mover e centralizar
- **WHEN** o usuário arrasta diagonalmente, amplia sobre um ponto e centraliza
- **THEN** o zoom conserva a âncora e a câmera interpola até a posição inicial e o zoom de 100%.

#### Scenario: Interromper a centralização
- **WHEN** o usuário interage com a câmera durante o retorno
- **THEN** a ação parte do enquadramento atual e interrompe o retorno, enquanto cliques adicionais em Centralizar mantêm a transição atual.
