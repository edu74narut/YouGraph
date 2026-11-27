## ADDED Requirements

### Requirement: LLM fundamentado
O assistente SHALL usar um adaptador LLM real quando configurado e declarar o modo ao usuário.

#### Scenario: React e checkout
- **WHEN** o avaliador pergunta por experiência em React e participação no checkout
- **THEN** a resposta cita vínculos persistidos, permite abrir evidências e realça nós e arestas na cena.

### Requirement: Permissões e consumo
O servidor SHALL excluir registros confidenciais antes de recuperar dados e limitar uso por sessão e instalação.

#### Scenario: Perguntar por avaliações privadas
- **WHEN** a consulta tenta acessar avaliações direta ou indiretamente
- **THEN** a resposta não divulga dados nem fornece IDs restritos ao modelo ou à UI.

### Requirement: Modo demonstrativo
O assistente SHALL usar recuperação autorizada determinística e rotular o modo demo na ausência de credenciais.

#### Scenario: Aplicação sem chave
- **WHEN** o usuário abre a consulta sem provedor configurado
- **THEN** a interface identifica modo demo e apresenta a cobertura e evidências disponíveis.
