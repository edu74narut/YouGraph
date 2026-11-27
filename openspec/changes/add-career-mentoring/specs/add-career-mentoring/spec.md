## ADDED Requirements

### Requirement: Plano pessoal
A aplicação SHALL permitir definir objetivos e acompanhar ações privadas por padrão.

#### Scenario: Concluir uma ação
- **WHEN** o titular atualiza o progresso
- **THEN** a árvore e a alternativa em lista exibem o novo estado após recarregar.

### Requirement: Oferta voluntária
Mentoria SHALL ser publicável e revogável pela pessoa responsável.

#### Scenario: Retirar oferta
- **WHEN** o mentor revoga a disponibilidade
- **THEN** a oferta deixa de aparecer para outros usuários.
