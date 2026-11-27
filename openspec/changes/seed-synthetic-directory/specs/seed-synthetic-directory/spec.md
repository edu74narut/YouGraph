## ADDED Requirements

### Requirement: Dados reproduzíveis
A carga SHALL produzir 150 colaboradores, cinco departamentos, cerca de 40 projetos, mais de 100 competências e centenas de relações com IDs estáveis.

#### Scenario: Reexecutar o seed
- **WHEN** a mesma versão do seed roda duas vezes na base demonstrativa
- **THEN** os registros e vínculos mantêm IDs, contagens e integridade referencial.

### Requirement: Histórico coerente
A base SHALL conter contribuições, trajetórias, objetivos e mentorias voluntárias vinculados a entidades existentes.

#### Scenario: Evidências de checkout
- **WHEN** o avaliador busca pessoas com React no projeto de checkout
- **THEN** o seed fornece interseção verificável de competência registrada e participação.
