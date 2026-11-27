## ADDED Requirements

### Requirement: Catálogo editável
A API SHALL permitir que papéis autorizados cadastrem e atualizem descrição, tecnologias, período, situação e equipe de projetos.

#### Scenario: Salvar projeto
- **WHEN** liderança autorizada cria projeto válido
- **THEN** o projeto aparece no catálogo com autoria e equipe registradas.

### Requirement: Vínculo no grafo
O registro de uma contribuição SHALL atualizar a projeção autorizada do grafo.

#### Scenario: Contribuir e voltar ao grafo
- **WHEN** um colaborador registra uma contribuição válida
- **THEN** a evidência persistida aparece após atualização da consulta e o vínculo exibe sua fonte.
