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

### Requirement: Colaboração entre áreas
O catálogo SHALL identificar a área responsável e aceitar contribuições de qualquer colaborador autorizado, independentemente da sua área. Busca, grafo e assistente SHALL usar as participações autorizadas.

#### Scenario: Contribuição de outra área
- **WHEN** uma pessoa de Tecnologia contribui em um projeto de Marketing
- **THEN** sua área continua sendo Tecnologia e a participação aparece no projeto, no perfil autorizado e na exploração por evidências.

#### Scenario: Buscar por responsabilidade e equipe
- **WHEN** a consulta solicita participantes de Tecnologia em projetos de Marketing
- **THEN** a recuperação separa a área responsável do projeto da área de cada participante.
