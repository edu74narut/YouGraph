## ADDED Requirements

### Requirement: Visão agregada
A visão SHALL mostrar agregados de departamentos, projetos e conhecimentos, sem ranking de pessoas.

#### Scenario: RH explora uma competência
- **WHEN** um avaliador entra como RH e abre uma área
- **THEN** os totais e atalhos correspondem ao catálogo autorizado.

### Requirement: Escopo de RH
A API SHALL limitar os agregados ao papel autorizado e excluir registros confidenciais.

#### Scenario: Consulta sem permissão
- **WHEN** uma sessão de colaborador busca agregados de RH diretamente pela API
- **THEN** o servidor responde 403 sem dados.
