## ADDED Requirements

### Requirement: URL acessível
A demonstração SHALL ser acessível por HTTPS sem instalar dependências.

#### Scenario: Avaliador externo
- **WHEN** uma sessão anônima de navegador abre a URL autorizada
- **THEN** é possível entrar, explorar grafo, abrir perfil, registrar contribuição e consultar o LLM se configurado.

### Requirement: Custos e isolamento
A implantação SHALL permanecer em planos gratuitos e preservar segredos e isolamento dos visitantes.

#### Scenario: Validação antes da avaliação
- **WHEN** a equipe executa os fluxos em dois navegadores
- **THEN** a base contém apenas dados sintéticos, as alterações são isoladas e o limite de consumo é confirmado.
