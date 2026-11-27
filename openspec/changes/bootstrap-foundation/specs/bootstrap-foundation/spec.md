## ADDED Requirements

### Requirement: Status da aplicação
A API SHALL expor sondas distintas de processo e de banco, com respostas tipadas.

#### Scenario: Banco indisponível
- **WHEN** o PostgreSQL não responde
- **THEN** liveness retorna 200, readiness retorna 503 e o corpo omite detalhes internos.

### Requirement: Artefato único
O serviço SHALL servir a SPA e manter respostas de API em JSON.

#### Scenario: Rota desconhecida
- **WHEN** uma rota inexistente sob /api é acessada
- **THEN** a API responde 404 JSON, e uma rota de navegação da SPA pode receber index.html.

### Requirement: Instalação reproduzível
O projeto SHALL fixar as dependências da aplicação e versionar a configuração PostgreSQL.

#### Scenario: Instalação limpa
- **WHEN** a equipe instala com o lockfile e executa pnpm check
- **THEN** build, tipos e testes Vitest passam, e o Compose valida sua configuração.

### Requirement: Execução empacotada
O projeto SHALL disponibilizar e verificar o fluxo de execução com Compose e de navegador com Playwright.

#### Scenario: Smoke em navegador
- **WHEN** o app e o PostgreSQL foram iniciados pelo Compose com a migration aplicada
- **THEN** o navegador abre a SPA e a sonda readiness retorna 200.
