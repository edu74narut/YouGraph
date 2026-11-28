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

### Requirement: Revisões independentes do objetivo
Minha carreira SHALL persistir objetivo, competências escolhidas, etapas e seu progresso. Alterações no objetivo SHALL manter versões anteriores com suas conclusões.

#### Scenario: Alterar o objetivo depois de concluir uma atividade
- **WHEN** a pessoa conclui uma etapa e altera o objetivo
- **THEN** o objetivo anterior permanece no histórico com a etapa concluída, e a nova trilha pode ser acompanhada separadamente.

### Requirement: Desenvolvimento a partir de evidências
Minha carreira SHALL usar competências do catálogo autorizado para relacionar pessoas, ofertas voluntárias e projetos existentes. O assistente SHALL consultar o plano privado localmente e somente por iniciativa da pessoa.

#### Scenario: Explorar o objetivo com o assistente
- **WHEN** a pessoa abre o assistente e envia a pergunta sobre o próprio objetivo
- **THEN** o catálogo autorizado fundamenta as sugestões e o conteúdo do plano fica fora das requisições ao provedor.

### Requirement: Publicação voluntária do título
A carreira SHALL ser privada por padrão. O título pode ser compartilhado explicitamente em perfil já compartilhado. Descrição, trilha, progresso e histórico SHALL permanecer acessíveis somente ao titular.

#### Scenario: Compartilhar o título
- **WHEN** a pessoa publica o título de um objetivo ativo
- **THEN** leitores autorizados veem apenas o título e uma revisão posterior volta ao estado privado.
