## ADDED Requirements

### Requirement: Perfil rico
O diretório SHALL permitir consulta de perfis compartilháveis com trajetória, certificações, conexões, competências contextualizadas e projetos.

#### Scenario: Abrir perfil pela prévia
- **WHEN** um usuário seleciona Abrir perfil completo
- **THEN** o perfil mostra as informações compartilhadas, com contribuições individuais e objetivos publicados.

### Requirement: Edição própria
A API SHALL autorizar somente o titular no escopo da sessão de demonstração.

#### Scenario: Dois visitantes da mesma persona
- **WHEN** o primeiro salva uma experiência na própria sessão
- **THEN** ela permanece após recarregar e a segunda sessão não recebe essa edição.
