## ADDED Requirements

### Requirement: Transições da experiência profissional
As superfícies profissionais SHALL manter o conteúdo e as ações acessíveis durante transições de estado.

#### Scenario: Abrir Conexões
- **WHEN** uma pessoa alterna para Conexões no perfil profissional
- **THEN** a linha inferior da navegação é o único separador antes do título Conexões por projeto.

#### Scenario: Fechar um painel
- **WHEN** uma pessoa fecha o perfil rápido, a lista ou o assistente
- **THEN** o painel fechado sai da navegação por teclado e a animação respeita a preferência de movimento reduzido.
