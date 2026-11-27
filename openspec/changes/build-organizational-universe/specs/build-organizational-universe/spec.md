## ADDED Requirements

### Requirement: Cinco constelações independentes
A Home SHALL mostrar Tecnologia, Produto, Recursos Humanos, Operações e Marketing com órbitas de densidades, formatos, períodos e sentidos distintos, sem arestas interáreas.

#### Scenario: Cena inicial
- **WHEN** o universo carrega com os cinco departamentos
- **THEN** rótulos e ícones ficam nítidos acima das partículas e as contagens coincidem com o diretório.

### Requirement: Navegação espacial
A Home SHALL oferecer pan livre, zoom no cursor, botões de zoom, centralização e pausa de animações.

#### Scenario: Mover e centralizar
- **WHEN** o usuário arrasta diagonalmente, amplia sobre um ponto e centraliza
- **THEN** o ponto sob o cursor permanece ancorado ao ampliar e a câmera volta à posição inicial ao centralizar.

### Requirement: Entrada acessível
A Home SHALL permitir abertura de cada departamento por clique, toque ou teclado, com salto cromático durante a navegação padrão.

#### Scenario: Movimento reduzido
- **WHEN** o usuário com movimento reduzido ativa Tecnologia com Enter
- **THEN** a rota muda, o foco vai para o título e órbitas, parallax e transição espacial permanecem parados.

### Requirement: Resiliência e responsividade
A Home SHALL mostrar carregamento, erro recuperável e ausência de dados e oferecer áreas acessíveis em telas estreitas.

#### Scenario: Tela móvel
- **WHEN** a cena abre com largura de 390 px
- **THEN** as cinco áreas estão disponíveis sem corte de rótulos ou sobreposição de controles e a lista permite navegação por teclado.

#### Scenario: Recuperar uma consulta do diretório
- **WHEN** a consulta falha e o visitante solicita nova tentativa
- **THEN** a tela alterna de erro para carregamento, repete a requisição autenticada e apresenta os dados, o estado vazio ou um novo erro. Uma sessão inválida retorna ao login.

#### Scenario: Explorar o fundo profundo
- **WHEN** a câmera se desloca
- **THEN** as camadas de estrelas e poeira respondem com profundidades distintas, as galáxias ficam ao fundo e os controles conservam suas posições.
